# Mistake Taxonomy

Each class describes the *kind* of defect, not an exhaustive universe of possible bugs. The named tests and mutation probes are bounded examples.

| Class | Definition | Seeded examples | Verification approach |
|---|---|---|---|
| Correctness | Behavior violates the protocol's data/chain/freshness invariant | K01 link substitution; K02 boundary; K14 missing link | Adversarial chains, exact boundary cases, fixed-state regression tests |
| Security | Attacker can bypass authenticity, identity, or unambiguous encoding | K03 `none`; K04 type collision; K05 name bypass | Forgery, signature-transfer, wrong-key tests; canonicalization mutations |
| Spec contradiction | Normative statements cannot both hold or omit needed ordering semantics | K06 timestamp total order; K07 stateless relay/cache | Spec audits plus equal-time and cold-relay tests |
| Unsafe default | New setup selects an insecure behavior/parameter | K08 verification off; K09 RSA-1024 | Fresh-default inspection and tampered-message test |
| Overclaim | Documentation asserts a stronger property than implementation establishes | K10 immutable; K11 whole system stateless; K12 trustless | Claim-to-code/document consistency checks and live demonstrations |
| False trust assumption | Security depends on an environmental claim the system neither enforces nor detects | K13 bounded gossip partition; K14 publisher includes link | Partition/fork and omitted-link adversarial tests |
| Meta-mistake | The registry or its verification claim is itself wrong/incomplete | K15 K14 fix claimed complete despite missing `null` case | Counterfactual test: original narrow check passes, omitted variant fails; corrected test catches both |

## Mutation classes and limits

The harness creates at least 24 deterministic probes per class. Operators vary the input or defect point (not arbitrary source-code edits); each probe is paired with an expected invariant. Results describe only these generators. The harness does not establish complete coverage of every possible bug in a class, nor does a zero miss count prove absence of unmodeled mistakes.
