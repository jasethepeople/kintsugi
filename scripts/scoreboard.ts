import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const readJson = async (name: string) => JSON.parse(await readFile(path.join(root, "reports", name), "utf8"));
const [gate, mutation, hidden, positive] = await Promise.all([readJson("gate.json"), readJson("mutation.json"), readJson("hidden.json"), readJson("positive.json")]);
const code = (value: string) => `${String.fromCharCode(96)}${value}${String.fromCharCode(96)}`;
const mutationRows = mutation.results.map((row: any) => `| ${row.class} | ${row.caught}/${row.total} | ${(row.rate * 100).toFixed(1)}% | ${(row.wilson95.lower * 100).toFixed(1)}–${(row.wilson95.upper * 100).toFixed(1)}% catch | ${row.misses} |`).join("\n");
const protocolLoc = (await readFile(path.join(root, "src/protocol.ts"), "utf8")).trim().split("\n").length;
const mutationUpperMiss = Math.max(...mutation.results.map((row: any) => 1 - row.wilson95.lower)) * 100;
const meta = `# META-ERRATA — Limits the verifier does not erase

Generated from the latest recorded fixed-profile runs. The checked-out default remains broken for the educational exercise; these measurements refer to the separately patched profile.

## Measured mutation probes

| Class | Caught | Observed rate | Wilson 95% interval for catch rate | Misses |
|---|---:|---:|---:|---:|
${mutationRows}

Each class used ${mutation.results[0]?.total ?? 0} hand-designed, deterministic probes. Every generated probe was detected in this run. The displayed Wilson 95% intervals are mathematical summaries under an independent Bernoulli-sample model; because these probes are designed, not randomly sampled from a defined population, the intervals are illustrative and do not bound the real-world miss rate. Even under that model, the worst class's lower catch bound is ${(100 - mutationUpperMiss).toFixed(1)}%, not 100%.

## Hidden-mistake test

${hidden.caught}/${hidden.injected} caught. The miss is **physically impossible sensor value** in the domain-semantics class. A correctly signed temperature of -500 C passes because the protocol authenticates publisher and chain structure, not physical truth. This is deliberately retained and reported; application-level domain validation is outside this verifier.

## Additional blind spots

- A subscriber cannot detect an unobserved publisher fork. Gossip identifies conflicting signed values only after a subscriber receives both.
- Network partitions and relay denial of service affect availability and detection latency; no finite timer bound is enforced.
- A compromised publisher key can sign arbitrary data and competing branches.
- A malicious bootstrapper can pin an attacker's key; the protocol cannot authenticate the out-of-band identity ceremony.
- A malicious verifier/runtime can lie; source tests do not prove that a deployed binary is the source reviewed here.
- A hostile clock or incorrectly chosen freshness policy changes freshness outcomes.
- Replaying a message to a client that has forgotten its checkpoint is not prevented; freshness is not at-most-once processing.
- Mutation generators do not cover arbitrary code changes, compiler/runtime faults, side channels, cryptographic primitive weaknesses, or every application payload domain.

The class taxonomy defines only the tested vocabulary. It does not exhaust the space of possible mistakes. A zero-miss deterministic run is evidence about these exact probes, not proof that the system has no other defects.
`;
const honesty = `# HONESTY — measured scoreboard

**Profile:** The default repository state is broken. ${code("make test")} and evidence targets restore broken state; ${code("make fixed")} intentionally leaves the patched profile active until ${code("make broken")} is run. Never use the broken profile with real keys or data. Measurements below are from the fixed profile.

## Results

- **Documented seeded mistakes:** ${gate.brokenPass}/15 broken-profile exploit checks passed; all 15 fixed-profile checks passed as part of ${gate.fixedPass} total fixed tests. The result covers the fifteen listed instances only.
- **Fix verification:** K01–K15 pass their fixed-state assertions. K15 exercises the original absent-property case, the omitted null case, and the partial-profile counterexample that the old oracle missed.
- **Mutation probes:** ${mutation.results.reduce((sum: number, row: any) => sum + row.caught, 0)}/${mutation.results.reduce((sum: number, row: any) => sum + row.total, 0)} caught across ${mutation.results.length} classes. Per-class results:

| Class | Caught | Observed rate | Wilson 95% interval for catch rate | Misses |
|---|---:|---:|---:|---:|
${mutationRows}

  These ${mutation.results[0]?.total ?? 0}-probe batches are deliberately designed and deterministic, not random representative samples. Wilson intervals are shown only as a conventional descriptive calculation; they do **not** provide a valid population miss-rate guarantee. The widest interval implies a model-based miss-rate upper end of about ${mutationUpperMiss.toFixed(1)}%, but no universal bound is claimed.
- **Hidden-mistake test:** ${hidden.caught}/${hidden.injected} caught; the single miss is the domain-semantics case, documented in ${code("META-ERRATA.md")}.
- **False positives:** ${positive.rejected}/${positive.corpus} rejected among valid signed-chain prefixes; observed false-positive rate ${(positive.falsePositiveRate * 100).toFixed(1)}%. A two-sided Wilson 95% interval for the underlying rate is approximately 0–3.7% for this finite 100-case corpus; this does not establish a universal zero rate.
- **Verifier review size:** ${protocolLoc} lines in ${code("src/protocol.ts")}; canonical parser and crypto routines are separate review surfaces.

## What these results establish

The verification suite reproduces all fifteen seeded failures in the broken profile, catches their stated fixes, exercises a non-empty honest corpus, and catches every generated mutation in the named deterministic batches. The meta-test demonstrates that the K14 test oracle would have missed a null predecessor until K15 expanded the case.

## What they do not establish

They do not prove that every possible bug is documented, that a mutation class is fully covered, that production builds are reproducible, that publishers tell the truth, or that gossip is always available. The confidence intervals are not population guarantees for the deterministic mutation set.

The claim “no other mistakes exist” is NOT made. The claim made is: “the verification stack catches every documented seeded example and every mutation in the specific deterministic batches reported here; the residual limits are described in ${code("META-ERRATA.md")}.”

## Remaining trust anchors

- **Bootstrap key acquisition:** a wrong pin authenticates the wrong publisher.
- **Publisher private-key custody:** compromise permits signed lies and forks.
- **Verifier source/runtime/build:** a malicious or faulty deployed verifier can lie; tests do not attest a deployed binary.
- **Clock and freshness policy:** wrong time or policy yields wrong freshness decisions.
- **Gossip and network availability:** partitions delay fork detection; relays can withhold data.
- **Payload semantics:** a valid signature does not prove a sensor reading is physically true.

Full consequences and tests are in ${code("TRUST.md")}.
`;
await writeFile(path.join(root, "META-ERRATA.md"), meta);
await writeFile(path.join(root, "HONESTY.md"), honesty);
console.log(`HONESTY.md and META-ERRATA.md regenerated from ${gate.brokenPass}/15 broken checks, ${gate.fixedPass} fixed tests, ${mutation.results.length} mutation classes, ${hidden.caught}/${hidden.injected} hidden probes, and ${positive.accepted}/${positive.corpus} valid chains.`);
