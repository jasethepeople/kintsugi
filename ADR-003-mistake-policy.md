# ADR-003: Deliberate Defect Inclusion Policy

- Status: Accepted
- Decision: Ship the checked-out default in a visibly broken profile for education, label it non-production, and provide one auditable patch per defect. Tests prove seeded examples fail before and pass after patches.
- Context: The demonstration is about verification limits, but exploitable examples must remain isolated from real keys/data and never be presented as deployable secure software.
- Consequences: `make broken` is the default restoration path; `make fixed` applies all patches. The README prominently warns against production use. No patch is treated as evidence that unmodeled defects are absent.