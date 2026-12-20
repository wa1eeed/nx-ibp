# NX architecture and integration
- Reuse core capabilities; avoid creating new platforms or microservices without a clear benefit and ownership.
- NX Connect: capability-first unified APIs/SDK/MCP, per-provider adapters, explicit tenant/app routing, monitoring/audit/quotas. CARZ provider integrations go through NX Connect; do not introduce direct provider calls without an approved architectural change.
- NX Trust: digital trust, compliance and decision infrastructure; normalize provider evidence, keep source provenance, distinguish match vs no match vs unavailable, and avoid unsupported compliance claims.
- AI gateway and product runtime orchestration are separate from the engineering toolchain. Use model adapters, evaluation, scoped tools, budgets, traceability and human review. Choose models based on evidence; no automatic external transfer of restricted data.
- Financial operations must have deterministic business logic, transactions and reconciliation; AI can assist analysis and workflow coordination but must not autonomously decide or move funds.
- Maintain isolation between products, tenants, applications and environments. Keep shared engineering instructions free of production/customer data.
