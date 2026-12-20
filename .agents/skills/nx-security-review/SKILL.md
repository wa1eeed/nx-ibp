---
name: nx-security-review
description: Review authorized code and configurations for security, privacy and tenant isolation.
---

# nx-security-review
Read project context and applicable standards in .nx/standards/ (security.md, quality.md).

## Steps
1. Establish authorized scope; do not access production or use real customer data.
2. Inspect auth, tenant access, trusted boundaries, dependencies, secret handling and injection surfaces.
3. Record reproducible evidence, impact, severity and remediation; test safely.
4. Disclose coverage gaps and independent review needs; never claim guaranteed compliance.

## Output
Provide scope, evidence, concrete findings or changes, verification status and next action. Never fabricate execution, bypass approval or expose restricted data.
