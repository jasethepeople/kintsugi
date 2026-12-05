# ADR-001: Protocol Format and Key Scheme

- Status: Accepted
- Decision: Use strict canonical JSON, Ed25519 signatures, SHA-256 message IDs, publisher-key pinning, sequence numbers, and previous-message hashes.
- Context: The protocol must be reviewable, deterministic, and use only built-in cryptographic primitives. JSON type-preservation and exact bytes matter.
- Consequences: Canonicalization and schema validation are security-critical and tested independently. Key provenance remains external. Hash links establish local continuity, while gossip comparison is required for equivocation detection. Freshness requires a caller-provided clock.