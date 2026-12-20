---
name: nx-test-and-review
description: Create, execute and review evidence-based tests and code quality checks.
---

# nx-test-and-review
Read project context and applicable standards in .nx/standards/ (quality.md, security.md).

## Steps
1. Inspect actual project test/build commands and current baseline.
2. Add focused regression, negative/auth/tenant tests where applicable.
3. Run actual applicable commands with synthetic data.
4. Review diff; report commands, exit codes, failures, residual risks and what was not run.

## Output
Provide scope, evidence, concrete findings or changes, verification status and next action. Never fabricate execution, bypass approval or expose restricted data.
