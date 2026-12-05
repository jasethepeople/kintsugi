# KINTSUGI Delivery — Phase Results

Verification completed 2026-12-05. The repository is left in its deliberately broken educational profile.

| Phase | Result | Evidence | Remaining limit |
|---|---|---|---|
| 1. Contracts first | PASS | Wrote `PROMPT-ERRATA.md` before the protocol/trust contracts. Contract checks passed. The prompt's “exactly five” claim is false: the audit records nine issues. | The proposed RSA-1024 factoring benchmark is not claimed; configuration is verified, practical factoring is not. |
| 2. Core implementation | PASS | `make test`: 15 broken-profile exploit tests pass; fixed-profile suite passes 34 tests. A fixed-profile HTTP smoke test covered health, POST/hash, GET, and persistence after restart. | Relay storage provides availability, not authenticity; a relay can withhold blobs. |
| 3. Fifteen seeded defects | PASS | All 15 broken behaviors reproduce and all 15 fixed assertions pass. Patch profiles were round-tripped; the K15 test demonstrates the K14 partial-fix counterexample. | The deliberately broken default is unsafe until `make fixed` is applied. |
| 4. Verification stack | PASS, with one disclosed miss | 168/168 deterministic mutations caught across seven classes; 100/100 valid chains accepted. Hidden probes: 4/5 caught. | The miss is a correctly signed but physically impossible sensor value; payload-domain truth is out of scope. Wilson intervals are descriptive for these designed probes, not population guarantees. |
| 5. UI and operational docs | PASS | Local UI smoke-tested in broken and fixed profiles: profile warning/status, documents, exploit view, reports, and verifier API. README, skeptical review guide, trust matrix, honesty report, and meta-errata are present. | UI and relay are local development processes; neither was left running. |

## Final gate

`make scoreboard` and `make test` both passed. Latest gate totals: 15/15 broken checks and 34/34 fixed-profile tests. The scoreboard records seven mutation classes at 24/24 each, 4/5 hidden probes, and zero false positives in the 100-chain corpus. See `HONESTY.md` and `META-ERRATA.md` for the full numerical interpretation and caveats.
