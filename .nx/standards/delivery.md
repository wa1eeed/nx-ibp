# NX delivery, operations and handoff
- Use one issue/branch per bounded objective. Confirm current branch and working tree before edits; use separate worktrees for parallel work. Do not overwrite another agent's uncommitted changes.
- Code/config changes go through PRs; do not bypass branch protection, approval, or required checks. Keep human approval for production changes, secrets and high-impact operations. Automation that enforces these rules must be configured on each project; text alone is not enforcement.
- Use staging and synthetic test data before production. Define artifacts, environment-specific secret references, migration compatibility, backup/restore and rollback. Production deployment requires explicitly authorized separate action and post-deploy verification.
- For provider failures: bounded retries with backoff, timeout, reconciliation/idempotency, observable final state and manual escalation. Never retry a payment/publication blindly.
- Always leave persistent handoff: task/issue, branch and commit reference if available, scope and design decisions, files changed, commands/results, unresolved issues, and the next concrete action. Use the issue/PR or a task-specific docs file; no private secrets or customer data.
- Distinguish local work, committed work, pushed PR, merged change, staged release, and verified production. None implies the next.
