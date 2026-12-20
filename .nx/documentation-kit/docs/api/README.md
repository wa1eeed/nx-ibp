# Developer quickstart — synthetic contract only

This offline example describes an illustrative lookup. No NX service, price, SLA or credential is offered here. Replace all example values with an approved sandbox contract before live testing.

1. Import [the collection](lookup.postman_collection.json) and [local environment](sandbox.postman_environment.json). The reserved example.invalid host prevents accidental calls to a real product. Supply the approved sandbox origin and a temporary sandbox token locally. Never export populated secrets.
2. For a mock server implementing [the contract](openapi.json), request the synthetic lookup below. Use a disposable fixture and a token authorized for lookup reads.

~~~sh
curl --fail-with-body -H "Authorization: Bearer $SANDBOX_TOKEN" "$BASE_URL/v1/lookups/demo-001"
~~~

Expected 200 body is {"id":"demo-001","status":"matched"}. A 401 requires new credentials, 403 requires entitlement review, 404 indicates an unavailable record and 429 requires waiting for Retry-After. Reconcile uncertain billing before repeating a request. Never log tokens.

## Publishing a real API

Document registration, sandbox approval, production activation, scopes, key rotation and revocation. For each endpoint include method, path, headers, examples, validation, response schema, errors, rate limits, pagination, idempotency and support correlation IDs. Describe webhook event versions, signature verification, delivery, replay and duplicate handling where applicable. State version policy, sunset dates, SDK compatibility and migration examples. Test every published example against the approved sandbox and redact outputs.

## Subscription and per-query terms

For each plan record currency, tax treatment, effective date, period and reset time zone, allowed operations, included units, burst and sustained limits, hard cap or overage price, cancellation and access after expiry. Define billable event, treatment of no-match, duplicates, cache hits, timeouts, reversals and partial results. Show where to retrieve metered usage, dispute charges and reconcile invoices by request ID.

Synthetic example only. With 100 included units, 108 confirmed unique billable results and 2 duplicate deliveries excluded from the count, overage is 8 units. Multiply by the approved unit rate and add the plan fee and applicable tax per contract. Verify against ledger fixtures before publishing. Commercial and technical owners must confirm actual terms.

See the [agent integration worksheet](agent-access.md) for customer delegation and internal operations.
