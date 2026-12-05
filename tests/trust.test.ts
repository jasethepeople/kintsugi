import { describe, expect, test } from "bun:test";
import { generateKeys } from "../src/crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { FileContentStore } from "../src/store";
import { defects } from "../src/flags";
import { GossipView } from "../src/gossip";
import { ContentRelay } from "../src/relay";
import { createPoint, verifyChain } from "../src/protocol";
import { Publisher } from "../src/publisher";
import { Subscriber } from "../src/subscriber";
import type { Message } from "../src/types";

const now = 1_700_000_000_000;
const policy = { maxAgeMs: 30_000, futureSkewMs: 5_000, maxChainLength: 10_000 };

describe("fixed-profile trust boundaries", () => {
  test("fixed profile has every seeded patch enabled", () => {
    expect(Object.values(defects).every(value => !value)).toBe(true);
  });

  test("relay is request-stateless but uses persistent content storage", () => {
    const keys = generateKeys("Ed25519");
    const point = new Publisher(keys).publish({ temperatureC: 18 }, now);
    const store = new Map<string, string>();
    const first = new ContentRelay(store);
    const id = first.put(point);
    expect(new ContentRelay(store).get(id)).toEqual(point);
    expect(new ContentRelay().get(id)).toBeNull();
  });

  test("malicious relay cannot alter signed data or reorder a chain", () => {
    const keys = generateKeys("Ed25519");
    const publisher = new Publisher(keys);
    const root = publisher.publish({ n: 0 }, now);
    const child = publisher.publish({ n: 1 }, now + 1);
    expect(verifyChain([{ ...root, payload: { n: 10 } }, child], keys.publicKey, now + 1, policy)).toMatchObject({ ok: false, code: "SIGNATURE" });
    expect(verifyChain([child, root], keys.publicKey, now + 1, policy).ok).toBe(false);
  });

  test("gossip detects two authentic same-sequence branches only after observation", () => {
    const keys = generateKeys("Ed25519");
    const first = createPoint(keys, 0, now, null, { branch: "A" });
    const second = createPoint(keys, 0, now, null, { branch: "B" });
    expect(verifyChain([first], keys.publicKey, now, policy).ok).toBe(true);
    expect(verifyChain([second], keys.publicKey, now, policy).ok).toBe(true);
    const gossip = new GossipView();
    expect(gossip.observe(first)).toBeNull();
    expect(gossip.observe(second)).toMatchObject({ publisher: keys.publicKey, sequence: 0 });
  });

  test("a valid signature does not establish sensor truth", () => {
    const keys = generateKeys("Ed25519");
    const lie = new Publisher(keys).publish({ temperatureC: -500 }, now);
    expect(verifyChain([lie], keys.publicKey, now, policy).ok).toBe(true);
  });

  test("subscriber owns the local verified checkpoint", () => {
    const keys = generateKeys("Ed25519");
    const point = new Publisher(keys).publish({ n: 1 }, now);
    const subscriber = new Subscriber(keys.publicKey, policy);
    expect(subscriber.verify([point], now).ok).toBe(true);
    expect(subscriber.checkpoint()).toEqual([point]);
    expect(subscriber.checkpoint()).not.toBe(subscriber.checkpoint());
  });

  test("malicious reader can repeat a valid point when its local checkpoint is discarded", () => {
    const keys = generateKeys("Ed25519");
    const point = new Publisher(keys).publish({ n: 1 }, now);
    expect(verifyChain([point], keys.publicKey, now, policy).ok).toBe(true);
    expect(verifyChain([point], keys.publicKey, now, policy).ok).toBe(true);
  });

  test("a malicious verifier can lie; the deployment boundary is documented", () => {
    const keys = generateKeys("Ed25519");
    const point = new Publisher(keys).publish({ n: 1 }, now);
    expect(verifyChain([{ ...point, payload: { n: 2 } }], keys.publicKey, now, policy).ok).toBe(false);
    const untrustedVerifier = () => ({ ok: true, ids: [] });
    expect(untrustedVerifier().ok).toBe(true);
    expect(readFileSync(new URL("../TRUST.md", import.meta.url), "utf8")).toContain("arbitrary verifier code can lie");
  });

  test("freshness rejects stale and future points under the fixed clock policy", () => {
    const keys = generateKeys("Ed25519");
    const stale = createPoint(keys, 0, now - policy.maxAgeMs, null, { n: 1 });
    const future = createPoint(keys, 0, now + policy.futureSkewMs + 1, null, { n: 2 });
    expect(verifyChain([stale], keys.publicKey, now, policy)).toMatchObject({ ok: false, code: "STALE" });
    expect(verifyChain([future], keys.publicKey, now, policy)).toMatchObject({ ok: false, code: "FUTURE" });
  });

  test("HTTP relay round-trips content through its persistent backing store", async () => {
    const keys = generateKeys("Ed25519");
    const point = new Publisher(keys).publish({ temperatureC: 18 }, now);
    const directory = mkdtempSync(path.join(tmpdir(), "kintsugi-relay-"));
    try {
      const relay = new ContentRelay(new FileContentStore(directory));
      const { handleRelayRequest } = await import("../src/relay-http");
      const put = await handleRelayRequest(new Request("http://relay/messages", { method: "POST", body: JSON.stringify(point) }), relay);
      const { id } = await put.json() as { id: string };
      const restarted = new ContentRelay(new FileContentStore(directory));
      const get = await handleRelayRequest(new Request(`http://relay/messages/${id}`), restarted);
      expect(get.status).toBe(200);
      expect(verifyChain([await get.json()], keys.publicKey, now, policy).ok).toBe(true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("relay content is data, not a signing capability", () => {
    const keys = generateKeys("Ed25519");
    const point = new Publisher(keys).publish({ n: 1 }, now);
    const store = new Map<string, string>();
    const relay = new ContentRelay(store);
    const id = relay.put(point);
    store.set(id, JSON.stringify({ ...(point as Message), payload: { n: 2 } }));
    const served = relay.get(id);
    expect(served).not.toBeNull();
    expect(verifyChain([served!], keys.publicKey, now, policy).ok).toBe(false);
  });
});
