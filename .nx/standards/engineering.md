# NX engineering baseline
- Understand the business objective and existing code before choosing a solution. Prefer small compatible changes over speculative rewrites or duplicated services.
- Respect existing stack and conventions; new dependencies require necessity, licensing, security and maintenance review. Do not change architecture silently.
- Prefer predictable domain logic, typed contracts, validation, explicit errors, bounded retries and timeouts. Do not let AI decide critical money movement, access or compliance outcomes.
- Separate API/domain/infrastructure boundaries in proportion to actual complexity; enforce backward compatibility and safe migrations. Record material architecture decisions with alternatives and tradeoffs.
- For multi-tenant systems, derive tenant identity from a verified auth context, scope data access, test cross-tenant denial, and include tenant keys in relevant caches/queues/objects. Do not assume a UI filter enforces isolation.
- Interfaces: use existing design tokens, accessible keyboard navigation, readable responsive layouts, Arabic RTL and Tajawal where consistent with NX branding. Avoid copying third-party proprietary interfaces.
- Maintain project docs with confirmed facts; unknowns remain explicit. No fabricated metrics, completed tasks or test results.
