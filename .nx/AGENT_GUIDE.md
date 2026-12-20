# NX shared engineering instructions
Use this guide for every task. First read docs/nx/PROJECT_CONTEXT.md and the relevant existing repository docs and code. Unknowns must be verified; do not assume the product profile is the actual implementation.
- Follow .nx/standards/engineering.md, security.md, quality.md, delivery.md and architecture.md. Resolve conflicts between local conventions and mandatory NX safeguards with the owner before acting.
- Choose a relevant skill from .agents/skills/ (or .claude/skills/ in Claude). Read its SKILL.md if the client does not automatically activate it. Do not load all skills needlessly.
- Use .nx/roles/ for specialized guidance when needed. Only delegate if the client supports it and the task scope permits; otherwise use the role as a checklist. Each worker must have narrow permissions.
- Plan against actual code, use an isolated branch, run relevant tests, record evidence and handoff using .nx/templates/HANDOFF.md. Never declare success without verification.
- Do not modify these generated files manually. Request changes to the shared core; project-specific facts belong in docs/nx/PROJECT_CONTEXT.md and local instructions.
- Do not access production or deploy, move money, publish, alter sensitive policies or transfer restricted data unless separately authorized for that precise operation.

## Team handoff
Consult .nx/team.json and .nx/workflows.json. Select only relevant roles. Treat candidate resources as links pending review. Never install or execute them automatically. Modes describe intended behavior and do not grant access.
For each applicable stage record the input, responsible role, deliverable and evidence. If a required check fails, return it to its owner and repeat the affected checks. Mark missing independent review as pending when one agent covers multiple roles. Report actual participants separately from checklists. Escalate unresolved business decisions and stop before production.

Every change starts with documentation impact assessment. Follow .nx/standards/documentation.md and nx-documentation. Keep English project guides and instructions current in the same PR. Record justified no-impact decisions. Use the documentation-engineer role before review.
For new features assess MCP access for both operator and customer clients using .nx/standards/mcp.md. Use the mcp workflow for integration changes.
