import { canonicalize, parseJsonStrict } from "./canonical";
import { checkSignature, signMessage, validAlgorithm, type KeyPair } from "./crypto";
import { defects } from "./flags";
import { messageId } from "./hash";
import type { Message, Policy, VerifyCode, VerifyResult } from "./types";

export const DEFAULT_POLICY: Policy = { maxAgeMs: 30_000, futureSkewMs: 5_000, maxChainLength: 10_000 };

const fieldSet = new Set(["version", "publisher", "publisherName", "sequence", "timestamp", "prevHash", "payload", "alg", "signature"]);

function validPayload(value: unknown, depth = 0): boolean {
  if (depth > 32) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.length <= 10_000 && value.every(item => validPayload(item, depth + 1));
  if (typeof value === "object" && value) {
    return Object.getPrototypeOf(value) === Object.prototype && Object.keys(value).length <= 256 && Object.values(value).every(item => validPayload(item, depth + 1));
  }
  return false;
}

function validShape(value: unknown): value is Message {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const message = value as Record<string, unknown>;
  if (Object.keys(message).some(key => !fieldSet.has(key))) return false;
  if (message.version !== 1 || typeof message.publisher !== "string" || !/^[A-Za-z0-9_-]{20,1024}$/.test(message.publisher)) return false;
  if (typeof message.publisherName !== "string" || message.publisherName.length < 1 || message.publisherName.length > 128) return false;
  if (!Number.isSafeInteger(message.sequence) || (message.sequence as number) < 0) return false;
  if (!Number.isSafeInteger(message.timestamp) || (message.timestamp as number) < 0) return false;
  if (message.prevHash !== undefined && message.prevHash !== null && (typeof message.prevHash !== "string" || !/^[0-9a-f]{64}$/.test(message.prevHash))) return false;
  if (!validPayload(message.payload)) return false;
  if (message.alg !== "Ed25519" && message.alg !== "RS256" && message.alg !== "none") return false;
  if (message.signature !== undefined && (typeof message.signature !== "string" || message.signature.length > 1024 || !/^[A-Za-z0-9_-]+$/.test(message.signature))) return false;
  return true;
}

function reject(code: VerifyCode, at: number, detail: string): VerifyResult {
  return { ok: false, code, at, detail };
}

function validPolicy(policy: Policy, nowMs: number): boolean {
  return !!policy && typeof policy === "object" && Number.isSafeInteger(nowMs) &&
    Number.isSafeInteger(policy.maxAgeMs) && policy.maxAgeMs >= 0 &&
    Number.isSafeInteger(policy.futureSkewMs) && policy.futureSkewMs >= 0 &&
    Number.isSafeInteger(policy.maxChainLength) && policy.maxChainLength > 0;
}

export function verifyPoint(message: unknown, pinnedPublisher: string, nowMs: number, policy: Policy = DEFAULT_POLICY, at = 0): VerifyResult {
  if (!validPolicy(policy, nowMs)) return reject("LIMIT", at, "clock or verification policy is invalid");
  if (!validShape(message)) return reject("SCHEMA", at, "message shape is invalid");
  let canonical: string;
  try { canonical = canonicalize(message); } catch { return reject("SCHEMA", at, "message cannot be canonically serialized"); }
  if (Buffer.byteLength(canonical, "utf8") > 1_048_576) return reject("LIMIT", at, "message exceeds 1 MiB");
  const bypassName = defects.k05 && message.publisherName === "root";
  if (!bypassName && message.publisher !== pinnedPublisher) return reject("KEY", at, "publisher key does not match pinned key");
  if (!validAlgorithm(message.alg)) return reject("ALGORITHM", at, "algorithm is not enabled by the protocol profile");
  if (!defects.k08 && !bypassName && !checkSignature(message)) return reject("SIGNATURE", at, "signature verification failed");
  const oldestAllowed = nowMs - policy.maxAgeMs;
  if (message.timestamp < oldestAllowed || (!defects.k02 && message.timestamp === oldestAllowed)) return reject("STALE", at, "message is outside the freshness window");
  if (message.timestamp > nowMs + policy.futureSkewMs) return reject("FUTURE", at, "message timestamp is too far in the future");
  return { ok: true, ids: [messageId(message)] };
}

export function previousLinkAccepted(message: Message, expected: string, state: typeof defects = defects): boolean {
  if (!state.k01 && message.prevHash !== undefined && message.prevHash !== null && message.prevHash !== expected) return false;
  if (!state.k14 && message.prevHash === undefined) return false;
  if (!state.k15 && message.prevHash == null) return false;
  return true;
}

export function verifyChain(messages: unknown[], pinnedPublisher: string, nowMs: number, policy: Policy = DEFAULT_POLICY): VerifyResult {
  if (!validPolicy(policy, nowMs)) return reject("LIMIT", 0, "clock or verification policy is invalid");
  if (!Array.isArray(messages) || messages.length === 0) return reject("SCHEMA", 0, "chain must contain at least one message");
  if (messages.length > policy.maxChainLength) return reject("LIMIT", 0, "chain exceeds policy limit");
  const ids: string[] = [];
  let previous: Message | null = null;
  for (let index = 0; index < messages.length; index++) {
    const message = messages[index];
    const point = verifyPoint(message, pinnedPublisher, nowMs, policy, index);
    if (!point.ok) return point;
    if (!validShape(message)) return reject("SCHEMA", index, "message shape is invalid");
    if (message.sequence !== index) return reject("SEQUENCE", index, "sequence must be contiguous from zero");
    if (index === 0) {
      if (message.prevHash !== null) return reject("PREVIOUS_HASH", index, "genesis prevHash must be null");
    } else if (previous) {
      const expected = messageId(previous);
      if (!previousLinkAccepted(message, expected)) return reject("PREVIOUS_HASH", index, "non-genesis previous hash is absent or does not match the verified parent");
    }
    ids.push(point.ids[0]);
    previous = message;
  }
  return { ok: true, ids };
}

export function verifySerializedChain(raw: string, pinnedPublisher: string, nowMs: number, policy: Policy = DEFAULT_POLICY): VerifyResult {
  let parsed: unknown;
  try { parsed = parseJsonStrict(raw); } catch (error) { return reject("SCHEMA", 0, error instanceof Error ? error.message : "invalid JSON"); }
  if (!Array.isArray(parsed)) return reject("SCHEMA", 0, "serialized chain must be an array");
  return verifyChain(parsed, pinnedPublisher, nowMs, policy);
}

export function createPoint(keys: KeyPair, sequence: number, timestamp: number, prevHash: string | null | undefined, payload: Message["payload"], publisherName = "sensor-east"): Message {
  const unsigned: Message = {
    version: 1,
    publisher: keys.publicKey,
    publisherName,
    sequence,
    timestamp,
    ...(prevHash === undefined ? {} : { prevHash }),
    payload,
    alg: keys.alg,
  };
  return signMessage(unsigned, keys);
}

export function compareMessages(a: Message, b: Message): number {
  if (defects.k06) return a.timestamp - b.timestamp;
  if (a.sequence !== b.sequence) return a.sequence - b.sequence;
  const left = messageId(a);
  const right = messageId(b);
  return left < right ? -1 : left > right ? 1 : 0;
}
