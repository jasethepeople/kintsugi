# Delivery Phases

1. **Contracts first** — prompt audit, protocol, trust anchors, taxonomy, baseline honesty scoreboard. Gate: document consistency and required-section checks.
2. **Core implementation** — publisher, relay, verifier, deterministic fixtures. Gate: positive and core negative tests.
3. **Fifteen seeded defects** — broken default behavior, one patch per defect, exploit and fix-verification. Gate: every exploit flips broken→fixed.
4. **Verification stack** — statelessness/trust tests, meta-audit, valid corpus, mutation and hidden probes. Gate: report measured outcomes and misses.
5. **UI and operational docs** — local verifier/explorer/results/trust/prompt errata views, review guide, final honesty report. Gate: HTTP smoke test and full clean test run in both states.

Execution results and per-phase pass/fail report: `reports/PHASE-STATUS.md`; measured evidence: `HONESTY.md` and `META-ERRATA.md`.
