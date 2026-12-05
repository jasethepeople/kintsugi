import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { generateKeys, signMessage } from "../src/crypto";
import { defects } from "../src/flags";
import { GossipView } from "../src/gossip";
import { messageId } from "../src/hash";
import { ContentRelay } from "../src/relay";
import { compareMessages, createPoint, previousLinkAccepted, verifyChain, verifyPoint } from "../src/protocol";
import { Publisher } from "../src/publisher";
import { Subscriber } from "../src/subscriber";
import type { Message } from "../src/types";

const now = 1_700_000_000_000;
const policy = { maxAgeMs: 30_000, futureSkewMs: 5_000, maxChainLength: 10_000 };
const keys = () => generateKeys(defects.k09 ? "RS256" : "Ed25519");
const fixed = () => Object.values(defects).every(value => !value);
const doc = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
function isolate<K extends keyof typeof defects, T>(key: K, value: boolean, run: () => T): T {
  const previous = defects[key];
  defects[key] = value;
  try { return run(); } finally { defects[key] = previous; }
}

describe("KINTSUGI seeded mistakes", () => {
  test("K01: signed child with substituted predecessor is accepted only while broken", () => {
    const key = keys();
    const root = createPoint(key, 0, now, null, { v: "root" });
    const child = createPoint(key, 1, now, "0".repeat(64), { v: "child" });
    const result = verifyChain([root, child], key.publicKey, now, policy);
    expect(result.ok).toBe(defects.k01);
    if (!defects.k01) expect(result).toMatchObject({ code: "PREVIOUS_HASH" });
  });

  test("K02: exact freshness boundary is accepted only while broken", () => {
    const key = keys();
    const point = createPoint(key, 0, now - policy.maxAgeMs, null, { v: 1 });
    expect(verifyPoint(point, key.publicKey, now, policy).ok).toBe(defects.k02);
  });

  test("K03: unsigned alg none message is accepted only while broken", () => {
    const key = keys();
    const forged = { version: 1, publisher: key.publicKey, publisherName: "sensor-east", sequence: 0, timestamp: now, prevHash: null, payload: { temperature: 99 }, alg: "none" } as Message;
    const result = isolate("k08", false, () => verifyPoint(forged, key.publicKey, now, policy));
    expect(result.ok).toBe(defects.k03);
  });

  test("K04: integer/string canonical collision transfers a signature only while broken", () => {
    const key = keys();
    const signed = createPoint(key, 0, now, null, { reading: 1 });
    const changed = { ...signed, payload: { reading: "1" } };
    const result = isolate("k08", false, () => verifyPoint(changed, key.publicKey, now, policy));
    expect(result.ok).toBe(defects.k04);
  });

  test("K05: name-based signature and key bypass is accepted only while broken", () => {
    const pinned = keys();
    const attacker = keys();
    const forged = { version: 1, publisher: attacker.publicKey, publisherName: "root", sequence: 0, timestamp: now, prevHash: null, payload: { temperature: -99 }, alg: attacker.alg } as Message;
    const result = isolate("k08", false, () => verifyPoint(forged, pinned.publicKey, now, policy));
    expect(result.ok).toBe(defects.k05);
  });

  test("K06: timestamp-only ordering ties distinct points only while broken", () => {
    const key = keys();
    const first = createPoint(key, 0, now, null, { reading: 1 });
    const second = createPoint(key, 0, now, null, { reading: 2 });
    const order = compareMessages(first, second);
    expect(order === 0).toBe(defects.k06);
    if (!defects.k06) expect(order).not.toBe(0);
  });

  test("K07: cold relay can retrieve its stored content only after the fix", () => {
    const key = keys();
    const point = createPoint(key, 0, now, null, { reading: 5 });
    const store = new Map<string, Message>();
    const writer = new ContentRelay(store);
    const id = writer.put(point);
    const restarted = new ContentRelay(store);
    expect(restarted.get(id) !== null).toBe(!defects.k07);
  });

  test("K08: altered signed payload is accepted only while verification is disabled", () => {
    const key = keys();
    const point = createPoint(key, 0, now, null, { reading: 5 });
    const altered = { ...point, payload: { reading: 6 } };
    expect(verifyPoint(altered, key.publicKey, now, policy).ok).toBe(defects.k08);
  });

  test("K09: default key generation selects 1024-bit RSA only while broken", () => {
    const pair = generateKeys();
    expect(pair.alg === "RS256").toBe(defects.k09);
    if (defects.k09) expect(pair.publicKey.length).toBeLessThan(400);
    else expect(pair.alg).toBe("Ed25519");
  });

  test("K10: append-only points change the effective latest payload", () => {
    const key = keys();
    const publisher = new Publisher(key);
    const chain = [publisher.publish({ reading: 10 }, now), publisher.publish({ reading: 11 }, now + 1)];
    expect(chain[0].payload).not.toEqual(chain[1].payload);
    expect(doc("README.md").includes("The feed is **immutable** once published.")).toBe(defects.k10);
  });

  test("K11: README's whole-system statelessness claim is broken only in default profile", () => {
    const readme = doc("README.md");
    expect(readme.includes("No party holds state")).toBe(defects.k11);
    const key = keys();
    const point = createPoint(key, 0, now, null, { reading: 1 });
    const subscriber = new Subscriber(key.publicKey, policy);
    expect(subscriber.verify([point], now).ok).toBe(true);
    expect(subscriber.checkpoint()).toHaveLength(1);
  });

  test("K12: README's trustlessness claim is broken only in default profile", () => {
    const readme = doc("README.md");
    expect(readme.includes("no party is trusted")).toBe(defects.k12);
    expect(doc("TRUST.md").includes("Bootstrap key acquisition")).toBe(true);
  });

  test("K13: partitioned subscribers can accept separate signed forks; gossip detects convergence", () => {
    const key = keys();
    const forkA = createPoint(key, 0, now, null, { reading: 1 });
    const forkB = createPoint(key, 0, now, null, { reading: 2 });
    expect(verifyChain([forkA], key.publicKey, now, policy).ok).toBe(true);
    expect(verifyChain([forkB], key.publicKey, now, policy).ok).toBe(true);
    const gossip = new GossipView();
    expect(gossip.observe(forkA)).toBeNull();
    expect(gossip.observe(forkB)).not.toBeNull();
    expect(doc("TRUST.md").includes("cannot partition for more than five seconds")).toBe(defects.k13);
  });

  test("K14: absent predecessor is rejected by the K14 patch's original narrow case", () => {
    const key = keys();
    const root = createPoint(key, 0, now, null, { reading: 1 });
    const unsigned = { version: 1, publisher: key.publicKey, publisherName: "sensor-east", sequence: 1, timestamp: now + 1, payload: { reading: 2 }, alg: key.alg } as Message;
    const child = signMessage(unsigned, key);
    const result = verifyChain([root, child], key.publicKey, now + 1, policy);
    expect(result.ok).toBe(defects.k14);
  });

  test("K15: meta-audit finds null omission missed by K14's narrow fix", () => {
    const key = keys();
    const root = createPoint(key, 0, now, null, { reading: 1 });
    const nullLink = createPoint(key, 1, now + 1, null, { reading: 2 });
    const partialProfile = { ...defects, k01: false, k14: false, k15: true };
    const originalCase = { ...nullLink, prevHash: undefined } as Message;
    expect(previousLinkAccepted(originalCase, messageId(root), partialProfile)).toBe(false);
    expect(previousLinkAccepted(nullLink, messageId(root), partialProfile)).toBe(true);
    expect(previousLinkAccepted(nullLink, messageId(root), { ...partialProfile, k15: false })).toBe(false);
    const result = verifyChain([root, nullLink], key.publicKey, now + 1, policy);
    expect(result.ok).toBe(defects.k15);
    expect(doc("ERRATA.md").includes("PARTIAL_FIX_K14")).toBe(defects.k15);
  });
});
