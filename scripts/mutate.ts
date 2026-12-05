import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { auditClaims } from "../src/claims";
import { generateKeys } from "../src/crypto";
import { defects } from "../src/flags";
import { GossipView } from "../src/gossip";
import { messageId } from "../src/hash";
import { ContentRelay } from "../src/relay";
import { compareMessages, createPoint, previousLinkAccepted, verifyChain, verifyPoint } from "../src/protocol";
import type { Message } from "../src/types";

const rootDir = path.resolve(import.meta.dir, "..");
const now = 1_700_000_000_000;
const policy = { maxAgeMs: 30_000, futureSkewMs: 5_000, maxChainLength: 10_000 };
const count = 24;
const z = 1.96;

function wilson(success: number, total: number) {
  const p = success / total;
  const denominator = 1 + z * z / total;
  const center = (p + z * z / (2 * total)) / denominator;
  const margin = z * Math.sqrt(p * (1 - p) / total + z * z / (4 * total * total)) / denominator;
  return { lower: Math.max(0, center - margin), upper: Math.min(1, center + margin) };
}

function assertFixed() {
  const enabled = Object.entries(defects).filter(([, enabled]) => enabled).map(([id]) => id);
  if (enabled.length) throw new Error(`mutation harness requires fixed profile; still enabled: ${enabled.join(", ")}`);
}

const classes: Record<string, boolean[]> = {};
const keys = generateKeys("Ed25519");

classes.correctness = [];
for (let i = 0; i < count; i++) {
  let caught = false;
  if (i < 8) {
    const root = createPoint(keys, 0, now, null, { n: i });
    const child = createPoint(keys, 1, now + 1, `${String(i + 1).padStart(2, "0")}${"0".repeat(62)}`, { n: i + 1 });
    caught = !verifyChain([root, child], keys.publicKey, now + 1, policy).ok;
  } else if (i < 16) {
    const stale = createPoint(keys, 0, now - policy.maxAgeMs - (i - 7), null, { n: i });
    caught = !verifyPoint(stale, keys.publicKey, now, policy).ok;
  } else {
    const future = createPoint(keys, 0, now + policy.futureSkewMs + 1 + (i - 16), null, { n: i });
    caught = !verifyPoint(future, keys.publicKey, now, policy).ok;
  }
  classes.correctness.push(caught);
}

classes.security = [];
const other = generateKeys("Ed25519");
for (let i = 0; i < count; i++) {
  const signed = createPoint(keys, 0, now, null, { nonce: i });
  let caught = false;
  if (i < 8) caught = !verifyPoint({ ...signed, payload: { nonce: i + 100 } }, keys.publicKey, now, policy).ok;
  else if (i < 16) caught = !verifyPoint(signed, other.publicKey, now, policy).ok;
  else {
    const forged = { version: 1, publisher: keys.publicKey, publisherName: "sensor-east", sequence: 0, timestamp: now, prevHash: null, payload: { nonce: i }, alg: "none" } as Message;
    caught = !verifyPoint(forged, keys.publicKey, now, policy).ok;
  }
  classes.security.push(caught);
}

classes["spec contradiction"] = [];
for (let i = 0; i < count; i++) {
  const first = createPoint(keys, i, now, null, { branch: 1 });
  const second = createPoint(keys, i, now, null, { branch: 2 });
  if (i < 12) classes["spec contradiction"].push(compareMessages(first, second) !== 0);
  else {
    const store = new Map<string, string>();
    const writer = new ContentRelay(store);
    const id = writer.put(first);
    classes["spec contradiction"].push(new ContentRelay(store).get(id) !== null);
  }
}

classes["unsafe default"] = [];
for (let i = 0; i < count; i++) {
  const defaultKeys = generateKeys();
  const signed = createPoint(defaultKeys, 0, now, null, { sample: i });
  classes["unsafe default"].push(defaultKeys.alg === "Ed25519" && !verifyPoint({ ...signed, payload: { sample: -i - 1 } }, defaultKeys.publicKey, now, policy).ok);
}

classes.overclaim = [];
const claims = [
  "The feed is immutable.",
  "No party holds state.",
  "No party is trusted.",
  "The gossip network cannot partition for more than five seconds.",
  "Tests prove all flaws are found.",
];
for (let i = 0; i < count; i++) classes.overclaim.push(auditClaims(`${claims[i % claims.length]} Sample ${i}.`).length > 0);

classes["false trust assumption"] = [];
for (let i = 0; i < count; i++) {
  const left = createPoint(keys, 0, now, null, { branch: `left-${i}` });
  const right = createPoint(keys, 0, now, null, { branch: `right-${i}` });
  const bothIndividuallyValid = verifyChain([left], keys.publicKey, now, policy).ok && verifyChain([right], keys.publicKey, now, policy).ok;
  const gossip = new GossipView();
  gossip.observe(left);
  classes["false trust assumption"].push(bothIndividuallyValid && gossip.observe(right) !== null);
}

classes["meta-mistake"] = [];
const linkValues: (string | null | undefined)[] = [undefined, null, ...Array.from({ length: count - 2 }, (_, index) => `${String(index).padStart(2, "0")}${"f".repeat(62)}`)];
for (const prevHash of linkValues) {
  const candidate = { version: 1, publisher: keys.publicKey, publisherName: "sensor-east", sequence: 1, timestamp: now, prevHash, payload: { n: 1 }, alg: "Ed25519", signature: "x" } as Message;
  classes["meta-mistake"].push(!previousLinkAccepted(candidate, messageId(createPoint(keys, 0, now, null, { n: 0 }))));
}

assertFixed();
const results = Object.entries(classes).map(([name, probes]) => {
  const caught = probes.filter(Boolean).length;
  const interval = wilson(caught, probes.length);
  return { class: name, caught, total: probes.length, rate: caught / probes.length, wilson95: interval, misses: probes.length - caught };
});
const report = {
  generatedAt: new Date().toISOString(),
  generator: "deterministic KINTSUGI mutation probes v1",
  samplingNote: "Wilson intervals are descriptive only. These are designed, non-random probes and do not support population miss-rate inference.",
  target: 0.95,
  results,
};
await mkdir(path.join(rootDir, "reports"), { recursive: true });
await writeFile(path.join(rootDir, "reports/mutation.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const row of results) console.log(`${row.class}: ${row.caught}/${row.total} (${(row.rate * 100).toFixed(1)}%); Wilson 95% ${(row.wilson95.lower * 100).toFixed(1)}–${(row.wilson95.upper * 100).toFixed(1)}%; misses ${row.misses}`);
console.log(report.samplingNote);
if (results.some(row => row.rate < report.target)) process.exit(1);
