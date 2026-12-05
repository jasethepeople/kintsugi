import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { defects } from "../src/flags";
import { previousLinkAccepted, createPoint } from "../src/protocol";
import { messageId } from "../src/hash";
import { generateKeys } from "../src/crypto";
import type { Message } from "../src/types";

const root = new URL("..", import.meta.url);
const now = 1_700_000_000_000;

describe("patch and meta-fix verification", () => {
  test("all fifteen patches have one unique manifest entry and fixed flags", () => {
    expect(Object.values(defects).every(value => !value)).toBe(true);
    const ids = Array.from({ length: 15 }, (_, index) => String(index + 1).padStart(2, "0"));
    for (const id of ids) {
      const patch = JSON.parse(readFileSync(new URL(`PATCHES/${id}.json`, root), "utf8"));
      expect(patch.id).toBe(`K${id}`);
      expect(patch.value).toBe(false);
    }
  });

  test("K15 exercises original absent-field case, null omission, and old-oracle counterexample", () => {
    const keys = generateKeys("Ed25519");
    const parent = createPoint(keys, 0, now, null, { n: 0 });
    const expected = messageId(parent);
    const absent = { version: 1, publisher: keys.publicKey, publisherName: "sensor-east", sequence: 1, timestamp: now + 1, payload: { n: 1 }, alg: keys.alg } as Message;
    const nullLink = createPoint(keys, 1, now + 1, null, { n: 2 });
    const partial = { ...defects, k01: false, k14: false, k15: true };
    expect(previousLinkAccepted(absent, expected, partial)).toBe(false);
    expect(previousLinkAccepted(nullLink, expected, partial)).toBe(true);
    expect(previousLinkAccepted(nullLink, expected, { ...partial, k15: false })).toBe(false);
    expect(readFileSync(new URL("ERRATA.md", root), "utf8")).not.toContain("PARTIAL_FIX_K14");
  });
});
