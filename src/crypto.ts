import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { canonicalize } from "./canonical";
import { defects } from "./flags";
import type { Algorithm, Message } from "./types";

export type KeyPair = { alg: "Ed25519" | "RS256"; publicKey: string; privateKey: string };
const domain = Buffer.from("KINTSUGI/v1\0", "utf8");
const encode = (bytes: Buffer) => bytes.toString("base64url");
const decode = (value: string) => Buffer.from(value, "base64url");

export function generateKeys(algorithm?: "Ed25519" | "RS256"): KeyPair {
  const selected = algorithm ?? (defects.k09 ? "RS256" : "Ed25519");
  const pair = selected === "Ed25519"
    ? generateKeyPairSync("ed25519")
    : generateKeyPairSync("rsa", { modulusLength: defects.k09 ? 1024 : 2048, publicExponent: 0x10001 });
  return {
    alg: selected,
    publicKey: encode(pair.publicKey.export({ type: "spki", format: "der" }) as Buffer),
    privateKey: encode(pair.privateKey.export({ type: "pkcs8", format: "der" }) as Buffer),
  };
}

export function messageBody(message: Message): Omit<Message, "signature"> {
  const { signature: _signature, ...body } = message;
  return body;
}

export function signingBytes(message: Message): Buffer {
  return Buffer.concat([domain, Buffer.from(canonicalize(messageBody(message)), "utf8")]);
}

export function signMessage(message: Message, keys: KeyPair): Message {
  const unsigned = { ...message, alg: keys.alg };
  const privateKey = createPrivateKey({ key: decode(keys.privateKey), type: "pkcs8", format: "der" });
  const signature = keys.alg === "Ed25519"
    ? sign(null, signingBytes(unsigned), privateKey)
    : sign("sha256", signingBytes(unsigned), privateKey);
  return { ...unsigned, signature: encode(signature) };
}

export function validAlgorithm(algorithm: Algorithm): boolean {
  if (defects.k03 && algorithm === "none") return true;
  return defects.k09 ? algorithm === "RS256" : algorithm === "Ed25519";
}

export function checkSignature(message: Message): boolean {
  if (message.alg === "none" && defects.k03) return true;
  if (!message.signature || !message.publisher || (message.alg !== "Ed25519" && message.alg !== "RS256")) return false;
  try {
    const publicKey = createPublicKey({ key: decode(message.publisher), type: "spki", format: "der" });
    if (!/^[A-Za-z0-9_-]+$/.test(message.signature)) return false;
    const signature = decode(message.signature);
    if (encode(signature) !== message.signature) return false;
    return message.alg === "Ed25519"
      ? verify(null, signingBytes(message), publicKey, signature)
      : verify("sha256", signingBytes(message), publicKey, signature);
  } catch {
    return false;
  }
}
