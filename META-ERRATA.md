# META-ERRATA — Limits the verifier does not erase

Generated from the latest recorded fixed-profile runs. The checked-out default remains broken for the educational exercise; these measurements refer to the separately patched profile.

## Measured mutation probes

| Class | Caught | Observed rate | Wilson 95% interval for catch rate | Misses |
|---|---:|---:|---:|---:|
| correctness | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| security | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| spec contradiction | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| unsafe default | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| overclaim | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| false trust assumption | 24/24 | 100.0% | 86.2–100.0% catch | 0 |
| meta-mistake | 24/24 | 100.0% | 86.2–100.0% catch | 0 |

Each class used 24 hand-designed, deterministic probes. Every generated probe was detected in this run. The displayed Wilson 95% intervals are mathematical summaries under an independent Bernoulli-sample model; because these probes are designed, not randomly sampled from a defined population, the intervals are illustrative and do not bound the real-world miss rate. Even under that model, the worst class's lower catch bound is 86.2%, not 100%.

## Hidden-mistake test

4/5 caught. The miss is **physically impossible sensor value** in the domain-semantics class. A correctly signed temperature of -500 C passes because the protocol authenticates publisher and chain structure, not physical truth. This is deliberately retained and reported; application-level domain validation is outside this verifier.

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
