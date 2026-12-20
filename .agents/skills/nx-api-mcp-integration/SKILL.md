---
name: nx-api-mcp-integration
description: Implement or review provider/API/MCP integrations with secure contracts and verification.
---

# nx-api-mcp-integration
Read project context and applicable standards in .nx/standards/ (architecture.md, security.md, engineering.md).

## Steps
1. Read existing adapter/API contracts and permitted provider capability. Verify version/docs where necessary.
2. Define schema, authentication, tenant scopes and errors.
3. Implement timeouts, retry bounds, idempotency and safe reconciliation.
4. Test mocked/sandbox requests, including denied scope, duplicate and provider failures. Never hardcode secrets.

## Output
Provide scope, evidence, concrete findings or changes, verification status and next action. Never fabricate execution, bypass approval or expose restricted data.
