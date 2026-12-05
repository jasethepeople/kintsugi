import { describe, expect, test } from "bun:test";
import { generateKeys } from "../src/crypto";
import { verifyChain, verifySerializedChain } from "../src/protocol";
import { Publisher } from "../src/publisher";

const now = 1_700_000_000_000;
const policy = { maxAgeMs: 30_000, futureSkewMs: 5_000, maxChainLength: 10_000 };

describe("injected hidden mistakes (fixed profile)", () => {
  test("duplicate JSON keys are caught", () => {
    expect(verifySerializedChain('[{"version":1,"version":1}]', "key", now, policy).ok).toBe(false);
  });
  test("oversized raw input is caught", () => {
    expect(verifySerializedChain(" ".repeat(1_048_577), "key", now, policy).ok).toBe(false);
  });
  test("sequence gap is caught", () => {
    const keys = generateKeys("Ed25519");
    const publisher = new Publisher(keys);
    const first = publisher.publish({ n: 0 }, now);
    publisher.publish({ n: 1 }, now + 1);
    const third = publisher.publish({ n: 2 }, now + 2);
    expect(verifyChain([first, third], keys.publicKey, now + 2, policy).ok).toBe(false);
  });
  test("unknown fields are caught", () => {
    const keys = generateKeys("Ed25519");
    const valid = new Publisher(keys).publish({ n: 0 }, now);
    expect(verifyChain([{ ...valid, surprise: true }], keys.publicKey, now, policy).ok).toBe(false);
  });
  test("semantic plausibility is not checked: hidden blind spot", () => {
    const keys = generateKeys("Ed25519");
    const impossible = new Publisher(keys).publish({ temperatureC: -500 }, now);
    expect(verifyChain([impossible], keys.publicKey, now, policy).ok).toBe(true);
  });
});
