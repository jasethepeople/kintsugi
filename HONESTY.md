# HONESTY — measured scoreboard

**Profile:** The default repository state is broken. `make test` and evidence targets restore broken state; `make fixed` intentionally leaves the patched profile active until `make broken` is run. Never use the broken profile with real keys or data. Measurements below are from the fixed profile.

## Results

- **Documented seeded mistakes:** 15/15 broken-profile exploit checks passed; all 15 fixed-profile checks passed as part of 34 total fixed tests. The result covers the fifteen listed instances only.
- **Fix verification:** K01–K15 pass their fixed-state assertions. K15 exercises the original absent-property case, the omitted null case, and the partial-profile counterexample that the old oracle missed.
- **Mutation probes:** 168/168 caught across 7 classes. Per-class results:

| Class | Caught | Observed rate | Wilson 95% interval for catch rate | Misses |
|---|---:|---:|---:|---:|
| correctness | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| security | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| spec contradiction | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| unsafe default | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| overclaim | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| false trust assumption | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| meta-mistake | 24/24 | 100.0% | 86.2–100.0% catch | 0 |

  These 24-probe batches are deliberately designed and deterministic, not random representative samples. Wilson intervals are shown only as a conventional descriptive calculation; they do **not** provide a valid population miss-rate guarantee. The widest interval implies a model-based miss-rate upper end of about 13.8%, but no universal bound is claimed.
- **Hidden-mistake test:** 4/5 caught; the single miss is the domain-semantics case, documented in `META-ERRATA.md`.
- **False positives:** 0/100 rejected among valid signed-chain prefixes; observed false-positive rate 0.0%. A two-sided Wilson 95% interval for the underlying rate is approximately 0–3.7% for this finite 100-case corpus; this does not establish a universal zero rate.
- **Verifier review size:** 122 lines in `src/protocol.ts`; canonical parser and crypto routines are separate review surfaces.

## What these results establish

The verification suite reproduces all fifteen seeded failures in the broken profile, catches their stated fixes, exercises a non-empty honest corpus, and catches every generated mutation in the named deterministic batches. The meta-test demonstrates that the K14 test oracle would have missed a null predecessor until K15 expanded the case.

## What they do not establish

They do not prove that every possible bug is documented, that a mutation class is fully covered, that production builds are reproducible, that publishers tell the truth, or that gossip is always available. The confidence intervals are not population guarantees for the deterministic mutation set.

The claim “no other mistakes exist” is NOT made. The claim made is: “the verification stack catches every documented seeded example and every mutation in the specific deterministic batches reported here; the residual limits are described in `META-ERRATA.md`.”

## Remaining trust anchors

- **Bootstrap key acquisition:** a wrong pin authenticates the wrong publisher.
- **Publisher private-key custody:** compromise permits signed lies and forks.
- **Verifier source/runtime/build:** a malicious or faulty deployed verifier can lie; tests do not attest a deployed binary.
- **Clock and freshness policy:** wrong time or policy yields wrong freshness decisions.
- **Gossip and network availability:** partitions delay fork detection; relays can withhold data.
- **Payload semantics:** a valid signature does not prove a sensor reading is physically true.

Full consequences and tests are in `TRUST.md`.
