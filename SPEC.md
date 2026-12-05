# KINTSUGI Protocol Specification (sensor-feed profile)

**Status:** review contract, version 1.0. The working tree intentionally contains the defects listed in `ERRATA.md`; this document also intentionally retains the K06/K07 contradictions until their patches are applied. Do not treat the default checkout as a secure implementation.

## Scope and domain

KINTSUGI carries signed sensor observations. A publisher emits an append-only sequence of readings; a subscriber validates a chain against an out-of-band pinned publisher key. A relay stores and serves immutable message blobs by content hash. This protocol does not establish that sensor payloads are true, that a publisher's clock is accurate, or that a single observed chain is the only chain the publisher signed.

## Message format

A message is a UTF-8 JSON object with exactly these fields:

```json
{
  "version": 1,
  "publisher": "base64url-SPKI-DER-public-key",
  "publisherName": "sensor-east",
  "sequence": 0,
  "timestamp": 1760000000000,
  "prevHash": null,
  "payload": {"temperatureC": 21.5},
  "alg": "Ed25519",
  "signature": "base64url-signature"
}
```

`sequence` is a nonnegative safe integer. Genesis has sequence 0 and `prevHash: null`; each later message has sequence `previous.sequence + 1` and a lowercase 64-hex SHA-256 identifier in `prevHash`. Payload is JSON data. `publisherName` is display metadata only and never establishes trust.

## Cryptographic profile and canonical bytes

The fixed profile uses Node/Bun built-in Ed25519 and SHA-256 only. Public keys are SPKI DER and private keys are PKCS#8 DER, encoded base64url without padding. Canonical JSON recursively sorts object keys by Unicode code-point order, preserves JSON types, emits no insignificant whitespace, rejects non-finite numbers and unsupported values, and preserves array order. Duplicate object keys are rejected before parsing.

For signing, remove only the `signature` field and compute:

`signingBytes = UTF8("KINTSUGI/v1\\0" || canonicalJSON(unsignedMessage))`

The publisher signs those bytes with Ed25519. The message ID is lowercase hex SHA-256 over `UTF8("KINTSUGI/id/v1\\0" || canonicalJSON(fullMessage))`. Signatures, identifiers, and hashes are compared as exact bytes/strings; names are never key selectors.

The deliberately unsafe default profile may use RSA-1024, accept `alg: "none"`, or serialize types incorrectly; these are seeded mistakes and not alternate supported profiles. In the fixed profile, only Ed25519 is accepted.

## Chain and equivocation

A subscriber verifies one proposed chain from genesis: publisher key is pinned; all messages use that key; each signature and ID is valid; sequence increments by exactly one; each child links to the computed parent ID; and timestamps satisfy the caller's freshness policy. This proves continuity of the supplied chain, not that no other valid branch exists. If the same publisher signs two children of the same parent, both branches are locally valid. Subscribers detect equivocation only when gossip or another authenticated comparison brings both observations together. Gossip is detection, not prevention.

## Freshness policy

Default profile: maximum age 30,000 ms and future skew 5,000 ms. For a supplied `nowMs`, reject if `timestamp <= nowMs - maxAgeMs` or `timestamp > nowMs + futureSkewMs`. This is a per-verification acceptance window, not a replay cache; a client requiring at-most-once processing must persist consumed message IDs or sequence checkpoints. The broken K02 implementation uses `<` at the lower boundary.

## Relay and state boundary

The relay's content store is a persistent backing store; request handling is stateless with respect to publisher trust, freshness policy, and verification. It stores no signing keys and cannot create valid publisher signatures. Subscribers retain their locally verified chain/checkpoint. The broken K07 clause below is intentionally contradictory and load-bearing: **“The relay stores no state between requests. The gossip layer keeps a recent-message cache, and freshness validation depends on that cache.”** The K07 patch must move freshness decisions to the subscriber and clarify that persistence belongs to the backing store.

## Ordering statement (intentionally flawed K06)

**Broken statement:** “Messages are totally ordered by timestamp.” The same specification permits 5 seconds of clock skew and equal timestamps, so timestamp alone is not a total order. K06 patch replaces this with a total sequence order per publisher; timestamp is not an ordering key. Cross-publisher observations have no protocol-defined total order.

## Exact verification algorithm

Inputs: ordered message list `C`, pinned publisher key `K`, clock `now`, max age `A`, future skew `S`.

1. Reject empty input, malformed JSON, duplicate keys, unknown/missing fields, oversized input, invalid types, unsafe integers, or unsupported algorithm.
2. For each message `m`, reconstruct canonical unsigned bytes using the fixed profile. Require `m.publisher == fingerprint/encoding of K`, verify Ed25519 signature, and recompute the message ID.
3. For first message require `sequence == 0` and `prevHash == null`.
4. For each `i > 0`, require same publisher, `sequence[i] == sequence[i-1] + 1`, and `prevHash[i] == messageId(message[i-1])`.
5. For every message require `timestamp > now - A` and `timestamp <= now + S`.
6. Return `{ok:true, ids:[...], head: lastId}` only if every check passes; otherwise return a stable error code and failing index. No relay-provided metadata can override these checks.

Pseudocode:

```text
verifyChain(C, K, now, A, S):
    require 1 <= length(C) <= MAX_CHAIN
    for i, m in enumerate(C):
        validateStrictSchema(m)
        require m.publisher == encode(K)
        require m.alg == "Ed25519"
        require verify(K, domainSep || canonical(unsigned(m)), m.signature)
        require now - A < m.timestamp <= now + S
        if i == 0:
            require m.sequence == 0 and m.prevHash == null
        else:
            p = C[i-1]
            require m.sequence == p.sequence + 1
            require m.prevHash == messageId(p)
    return success(ids(C))
```

## Resource limits and errors

Maximum encoded message size is 1 MiB; maximum chain length is 10,000; maximum JSON nesting depth is 32. Verification is deterministic for fixed bytes, key, policy, and `nowMs`. Error codes are `SCHEMA`, `KEY`, `ALGORITHM`, `SIGNATURE`, `SEQUENCE`, `PREVIOUS_HASH`, `STALE`, `FUTURE`, and `LIMIT`. No error response is itself a proof of availability or global consistency.
