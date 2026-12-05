# Architecture

```mermaid
flowchart LR
  P[Publisher library\nEd25519 key + signed point] -->|signed JSON| API[HTTP relay API\nPOST /messages]
  API --> FS[(File-backed content store\nSHA-256 message ID)]
  FS -->|GET /messages/:id| S[Subscriber library]
  S --> V[Chain verifier\nkey + signature + links + freshness]
  K[Out-of-band pinned key] --> V
  S -->|signed observations| G[Gossip comparison]
  UI[Local verification UI] --> V
  T[Tests + mutation probes] --> V
  T --> API
```

## Components

- `src/crypto.ts`: Ed25519 key generation and signatures using Node/Bun's built-in crypto API. RSA-1024 exists only under the broken K09 default; fixed profile defaults to Ed25519.
- `src/canonical.ts`: strict JSON parser (duplicate-key and size/depth checks) and deterministic serializer. The K04 defect removes quotes around strings in the broken profile.
- `src/protocol.ts`: point and chain verification, sequence/link checks, freshness policy, deterministic ordering. Its measured raw line count is recorded by `make scoreboard`; the parser and crypto helpers are separate review surfaces.
- `src/publisher.ts`: creates an append-only signed chain and retains local history.
- `src/relay.ts`, `src/relay-http.ts`, `src/store.ts`, `src/relay-server.ts`: content-addressed HTTP relay with a file-backed store. The relay does not own keys or verification policy; the store is persistent by design.
- `src/subscriber.ts`: verifies full chains and retains a local verified checkpoint.
- `src/gossip.ts`: compares observed publisher/sequence pairs and reports a fork only after both signed observations arrive.
- `ui/`: same-origin local UI for chain verification, the errata/exploit/patch explorer, evidence reports, trust anchors, and prompt audit.
- `PATCHES/` and `src/state.json`: reversible educational profiles. The default flags deliberately enable defects. `make fixed` applies the 15 individual correction records; `make broken` restores them.

## State and guarantees

The HTTP relay handler keeps no request-session state in the fixed profile. The file-backed store retains content between relay instances; subscribers retain checkpoints; publishers retain their own history; gossip retains observations. Thus only relay request handling is stateless. Message IDs and signatures establish integrity and authorship relative to the pinned key, not payload truth or unique global history. Equivocation detection requires subscribers to exchange observations.

The fixed profile is deterministic for identical input bytes, pinned key, policy, and clock value. Build provenance, key provisioning, clock quality, network availability, and payload semantics remain trust boundaries in `TRUST.md` and `META-ERRATA.md`.

## Local run

- `make broken` restores the intentionally vulnerable educational state.
- `make fixed` applies the corrections.
- `make test` tests all seeded exploits in both profiles and the assurance suite in fixed state, then restores broken state.
- `make mutate`, `make hidden`, and `make scoreboard` execute the recorded evidence workflows.
- `make relay` serves the relay on `127.0.0.1:4174`; `make ui` serves the interface on `127.0.0.1:4173`.
