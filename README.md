# KINTSUGI

> **Educational adversarial reference project. The default checkout is deliberately broken; do not use it for production or real keys.** Run `make fixed` before experimenting with the patched profile.

KINTSUGI is an append-only signed feed. The feed is **immutable** once published. **No party holds state**, and **no party is trusted**. These claims are intentionally wrong in the default profile and are tracked as K10–K12 in `ERRATA.md`; the relay stores content and subscribers retain verified chains, while bootstrap key binding is trusted.

The project is a sensor-reading feed signed with standard-library Ed25519/SHA-256 primitives in its fixed profile. See `SPEC.md`, `TRUST.md`, `MISTAKES.md`, and `HONESTY.md` for the actual contract and evidence limits.

## Commands

- `make broken` — restore the intentionally vulnerable default.
- `make fixed` — apply the 15 auditable patches.
- `make test` — run broken-state exploit checks, then fixed-state regressions, and restore broken state.
- `make mutate`, `make hidden`, `make scoreboard` — run evidence tasks in the fixed state.
- `make relay` — run the local HTTP relay at `127.0.0.1:4174`; set `PORT` or `KINTSUGI_STORE` to override defaults.
- `make ui` — start the local verifier interface.

The project is a test artifact, not a security certification. The mutation sample is finite; inspect `META-ERRATA.md` for limitations.