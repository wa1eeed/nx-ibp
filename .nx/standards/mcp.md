# Agent interface standard

Assess each new feature across UI, API and MCP. Record audience coverage even for deferred capabilities. Prioritize existing business APIs so all interfaces share validation, billing and audit invariants. The engineering kit never provisions live access.

## Two independently governed surfaces
- NX operators use separately registered workloads or named staff delegation. Bind service identities to an environment, purpose, approved projects and tenant boundaries. Separate support, finance, engineering and platform administration. Require explicit, time-limited privileged access and audit for exceptional support.
- Third-party agents act through customer-authorized clients. Record client identity, user or workload, tenant, allowed purposes, scopes, expiry, revocation and subscription limits. Distinguish interactive delegation from explicitly provisioned unattended integrations. Provide grant inventory, renewal and immediate disablement. A paid plan alone confers no authority.
- Operators and customer tools have separate catalogs and credential audiences. Share implementations behind policy checks. Filter discovery and recheck every call, resource read and subscription. Deny by default. Never expose generic database, shell, credentials or unrestricted proxy tools.

## Contract and execution
Negotiate supported version, transport and capabilities. Design typed tools, bounded resources and reusable prompts where useful. Evaluate optional progress, cancellation, notifications, pagination and asynchronous status per client. Offer polling when streaming is unavailable. Treat external content as data. Limit output by field and size. Document error codes and recovery without exposing other tenants.
For HTTP use the applicable MCP authorization specification, protected resource metadata and audience-bound tokens. Validate issuer, signature, audience, expiry and grants through approved libraries. Never forward inbound credentials to a downstream provider. Keep local stdio secrets outside Git. Review redirects, egress, tenant binding and session ownership.
Enforce the intersection of client, subject, tenant, object, plan, tool and environment permissions on the server. Apply quotas before effects. Bind high-impact approvals to exact action, inputs, tenant, subject, client and expiry. Consume once. A model confirmation or tool hint is insufficient. Separate preparation, approval and execution.
For writes use stable scoped idempotency keys and payload fingerprints. Reconcile unknown results before replay. Deduplicate callbacks and billable events. Keep financial decisions in deterministic services. Log redacted correlation IDs, grant, tool version, decision, effect, latency and billing reference. Respect read-only maintenance and drain queued writes safely.

## Acceptance
Test synthetic success and denial for both audiences, spoofed tenant, wrong resource, revoked access, over-quota, role downgrade, approval replay, duplicate requests, timeout, cancellation and maintenance. Verify denied calls have no unauthorized output, mutation or charge. Record actual client version, checks and failures before enabling a tool. Keep production approval separate.

References: https://modelcontextprotocol.io/specification/latest/basic/authorization and https://modelcontextprotocol.io/specification/latest/basic/security_best_practices
