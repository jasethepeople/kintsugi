# Trust Anchors and Failure Consequences

KINTSUGI minimizes trust; it does not eliminate it. Verification can establish that signed bytes match a key and a supplied chain. It cannot establish that the key belongs to the intended sensor unless the bootstrap binding is right, or that a signed observation is true.

| Anchor / assumption | What depends on it | If wrong or unavailable | Test / evidence |
|---|---|---|---|
| Bootstrap key acquisition | Identity of publisher | Attacker key may be pinned as the sensor; all signatures then verify under the wrong identity | Wrong-key and key-substitution tests |
| Publisher private-key custody | Authentic origin of signatures | Compromise permits arbitrary signed readings and forks | Malicious publisher and equivocation tests; compromise cannot be cryptographically undone |
| Verifier source, runtime, and build | All local checks | Buggy/tampered verifier can lie; tests do not prove deployed binary matches source | Small LOC count, reproducible test commands; build provenance remains external |
| Clock and freshness policy | Age/future decisions | Clock error can reject fresh data or accept stale data | Boundary, future-skew, and false-positive corpus tests |
| Gossip channel | Cross-subscriber fork detection | Partition delays detection; no protocol can prove absent observations were never signed | Two-branch test and partition simulation |
| Backing content store | Availability of blobs | Data may be unavailable or deleted; integrity remains checkable when retrieved | Cold-relay persistence test |
| Sensor payload semantics | Truth of measurement | Validly signed lies remain valid signatures | Explicitly outside cryptographic verification; domain validation is an application responsibility |

## Intentionally false assumptions in the broken profile

These are the TRUST.md defects K13 and K14. `make fixed` replaces them with the table and the explicit limits above.

- **K13 (broken):** “The gossip network cannot partition for more than five seconds.” The implementation has no mechanism that enforces this bound.
- **K14 (broken):** “Publishers honestly include their previous-message hash.” The broken verifier does not require the field, so this assumption is load-bearing and unjustified.

Neither statement is part of the fixed trust model. In the fixed profile, arbitrary partition duration affects detection latency, not whether a locally supplied chain passes link validation. A publisher may sign a malicious value; the verifier checks its signature and chain structure, not honesty.

## Trust-boundary test matrix

- Malicious relay: substitute bytes, omit blobs, or reorder a supplied list. Integrity/link checks reject tampering and reordering; omission is detectable only when a subscriber knows a later sequence/head is expected; denial of service remains possible.
- Malicious publisher: sign wrong payloads or two valid successors. Wrong payload truth is out of scope; gossip comparison detects observed forks.
- Malicious verifier: arbitrary verifier code can lie. Independent source review and reproducible builds reduce, but do not eliminate, this trust.
- Malicious reader: can replay a previously valid point to itself. Freshness is time-bounded; at-most-once processing requires local state.
- Malicious bootstrapper: can supply the attacker's key. Out-of-band identity verification is essential and not automated here.
