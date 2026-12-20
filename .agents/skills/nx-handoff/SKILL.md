---
name: nx-handoff
description: Record durable work state so a different coding agent can continue safely.
---

# nx-handoff
Read project context and applicable standards in .nx/standards/ (delivery.md, quality.md).

## Steps
1. Identify task/issue and current branch, actual commit if any.
2. Record changes, decisions, evidence and outstanding failures.
3. State staging/production status truthfully and specify next action.
4. Save using .nx/templates/HANDOFF.md in the issue/PR or task-specific documentation, redacting secrets.

## Output
Provide scope, evidence, concrete findings or changes, verification status and next action. Never fabricate execution, bypass approval or expose restricted data.
