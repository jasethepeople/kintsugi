# Skeptical review guide

This is an adversarial teaching implementation, not a production recommendation. The repository defaults to the intentionally broken profile. Use generated test keys only.

## Reproduce the claims

1. Run `make test`. It exercises all 15 exploits against the broken default, applies all patches, runs the fixed-profile verification suites, and restores the broken profile even if a suite fails. Inspect `reports/gate.json` for the last captured totals.
2. Read each `EXPLOITS/NN.md`, `PATCHES/NN.json`, and corresponding KNN case in `tests/core.test.ts`. The broken test must demonstrate the documented failure; the fixed test must reject it or correct the claim. `PATCHES/` contains reversible, exact text edits and profile changes; `scripts/profile.ts` refuses ambiguous anchors.
3. Run `make mutate` and `make hidden`. The scripts temporarily select the fixed profile and restore broken state. Inspect `reports/mutation.json` and `reports/hidden.json`; the mutation generators are deterministic probes, not a random sample of all possible defects.
4. Run `make scoreboard`. It reruns the broken/fixed gates, the valid signed-chain corpus, mutation probes, and hidden probes, then regenerates `HONESTY.md` and `META-ERRATA.md` from machine-readable reports.
5. Inject one additional defect of your choice into a verifier or policy path, write a regression that fails before the fix and passes after it, and record whether the current stack notices it. Do not silently add the injected case to the documented registry before recording the result.
6. Read `PROMPT-ERRATA.md` to audit the original request, then `META-ERRATA.md` to see the domain-semantics miss and other limitations. Neither document claims completeness.

## Independent checks

- Confirm the default flags in `src/state.json` are all `true`; `make fixed` makes them all `false`; `make broken` restores them.
- Inspect `src/crypto.ts`: Ed25519 and SHA-256 are from the Node/Bun standard library; no third-party cryptography is installed.
- Independently change the pinned publisher key and tamper with a signed payload. The fixed verifier should reject both.
- Verify two same-sequence signed branches separately. Both are locally valid; then feed both observations to gossip. Detection occurs only after both are observed.
- Confirm that the relay's persistent backing store can be unavailable or lose data. Hashes detect altered data, not deletion or denial of service.
- Check the measured verifier size in `HONESTY.md`. It counts `src/protocol.ts` only; canonical parsing and crypto remain separate review surfaces.

## What a green run does not certify

A green test run does not certify an installed production binary, the correctness of the runtime or cryptographic primitives, sensor truth, bootstrap identity, future mutation classes, resistance to all side channels, or global non-equivocation without gossip. The confidence intervals in the reports are descriptive summaries for intentionally designed probes; they are not population guarantees.
