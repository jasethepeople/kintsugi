# ADR-002: Verification Evidence

- Status: Accepted
- Decision: Separate instance exploits, positive corpus checks, mutation probes, and hidden fixtures. Report observed sample rates with Wilson intervals and explicitly qualify their sampling model.
- Context: Passing tests prove only exercised behavior. Mutation testing can challenge the test suite but cannot prove universal class coverage.
- Consequences: A dedicated meta-test checks that a partial K14 fix passes the old narrow case but fails a second omitted-link case. Mutation results are empirical and seed-reproducible, not a security certification.