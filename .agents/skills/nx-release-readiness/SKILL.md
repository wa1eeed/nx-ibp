---
name: nx-release-readiness
description: Prepare a safe release or rollback plan without unapproved deployment.
---

# nx-release-readiness
Read project context and applicable standards in .nx/standards/ (delivery.md, quality.md, security.md).

## Steps
1. Inspect environment, artifacts, CI, secrets and migration flow.
2. Identify approvals, required checks, staging and backup/restore readiness.
3. Define rollout, health signals, rollback and post-deploy verification.
4. Stop before real production changes; report readiness or blockers.

## Output
Provide scope, evidence, concrete findings or changes, verification status and next action. Never fabricate execution, bypass approval or expose restricted data.
