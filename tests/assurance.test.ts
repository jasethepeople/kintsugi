import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { generateKeys } from "../src/crypto";
import { ContentRelay } from "../src/relay";
import { verifyChain, verifySerializedChain } from "../src/protocol";
import { Publisher } from "../src/publisher";
import { Subscriber } from "../src/subscriber";

const now = 1_700_000_000_000;
const policy = { maxAgeMs: 30_000, futureSkewMs: 5_000, maxChainLength: 10_000 };

describe("fixed-profile assurance", () => {
  test("100 valid signed points have zero false positives", () => {
    const keys = generateKeys("Ed25519");
    const publisher = new Publisher(keys);
    const chain = Array.from({ length: 100 }, (_, index) => publisher.publish({ temperatureC: 18.25 + index / 100, sensor: "east-1" }, now + index));
    const result = verifyChain(chain, keys.publicKey, now + 100, policy);
    expect(result.ok).toBe(true);
    expect(result.ok ? result.ids.length : 0).toBe(100);
  });

  test("subscriber stores verified chain state while relay serves persisted content after restart", () => {
    const keys = generateKeys("Ed25519");
    const publisher = new Publisher(keys);
    const chain = [publisher.publish({ temperatureC: 18 }, now)];
    const subscriber = new Subscriber(keys.publicKey, policy);
    expect(subscriber.verify(chain, now).ok).toBe(true);
    expect(subscriber.checkpoint()).toHaveLength(1);
    const store = new Map<string, string>();
    const relay = new ContentRelay(store);
    const id = relay.put(chain[0]);
    expect(new ContentRelay(store).get(id)).toEqual(chain[0]);
  });

  test("wrong bootstrap key and tampered relay response are rejected", () => {
    const keys = generateKeys("Ed25519");
    const other = generateKeys("Ed25519");
    const message = new Publisher(keys).publish({ temperatureC: 18 }, now);
    expect(verifyChain([message], other.publicKey, now, policy)).toMatchObject({ ok: false, code: "KEY" });
    const changed = { ...message, payload: { temperatureC: 180 } };
    expect(verifyChain([changed], keys.publicKey, now, policy)).toMatchObject({ ok: false, code: "SIGNATURE" });
  });

  test("serialized input rejects duplicate keys and resource-limit violations", () => {
    const keys = generateKeys("Ed25519");
    const duplicate = verifySerializedChain('[{"version":1,"version":1}]', keys.publicKey, now, policy);
    expect(duplicate).toMatchObject({ ok: false, code: "SCHEMA" });
    const oversized = verifySerializedChain(" ".repeat(1_048_577), keys.publicKey, now, policy);
    expect(oversized).toMatchObject({ ok: false, code: "SCHEMA" });
  });

  test("a chain with a missing sequence is rejected", () => {
    const keys = generateKeys("Ed25519");
    const publisher = new Publisher(keys);
    const root = publisher.publish({ temperatureC: 18 }, now);
    publisher.publish({ temperatureC: 18.1 }, now + 1);
    const third = publisher.publish({ temperatureC: 18.2 }, now + 2);
    expect(verifyChain([root, third], keys.publicKey, now + 2, policy)).toMatchObject({ ok: false, code: "SEQUENCE" });
  });

  test("small verifier audit surface stays measurable", () => {
    const source = readFileSync(new URL("../src/protocol.ts", import.meta.url), "utf8");
    expect(source.trim().split("\n").length).toBeLessThanOrEqual(160);
  });
});
