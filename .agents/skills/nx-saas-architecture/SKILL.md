---
name: nx-saas-architecture
description: Design or review multi-tenant SaaS and product architecture within NX.
---

# nx-saas-architecture
Read project context and applicable standards in .nx/standards/ (architecture.md, engineering.md, security.md).

## Steps
1. Map existing modules, services, tenancy and verified identity context.
2. Identify trust boundaries and data flows; avoid duplicate services.
3. Evaluate compatibility, tenant-aware keys, caches, queues and quotas.
4. Write an ADR for material changes with alternatives and negative isolation tests.

## Output
Provide scope, evidence, concrete findings or changes, verification status and next action. Never fabricate execution, bypass approval or expose restricted data.
