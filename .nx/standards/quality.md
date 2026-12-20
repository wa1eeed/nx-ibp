# NX quality and acceptance
Before code: define expected behavior, non-goals, impacted interfaces, data/security risks and acceptance checks. For defects try to reproduce first.
During code: preserve compatibility, add focused unit/integration tests; add auth and cross-tenant negative cases for scoped data; exercise retries, failure paths and replay for side effects. Use synthetic data.
Before PR: run actual repo-specific lint, typecheck, tests, build, applicable dependency/secret scanning and relevant migrations against disposable databases. Record commands, exit codes and meaningful outputs. If not possible, state why and identify remaining tests.
For UI changes, verify responsive layouts, RTL where needed, keyboard navigation and error/loading/empty states.
No “passed”, “deployed”, “secure” or “complete” claim without evidence. Review critical changes independently; never hide failing checks. Definition of done includes docs, rollback and handoff.
