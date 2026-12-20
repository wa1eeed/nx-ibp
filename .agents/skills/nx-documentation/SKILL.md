---
name: nx-documentation
description: Maintain English docs with code changes, onboarding, database migrations, API contracts, integration examples and release notes.
---
1. Read .nx/standards/documentation.md. Inventory existing README, guides, generated references, tests and deployment instructions. Reuse authoritative paths and keep incoming links valid. Preserve original translations until equivalence is reviewed.
2. Map changed behavior to user tasks and source evidence. Use .nx/documentation-kit only for missing material. Replace prompts with verified facts. Label proposals and blocked checks. Keep synthetic examples separate from product documentation.
3. For APIs reconcile method, path, input, output, example, auth, errors and billing with the implemented router and tests. Distinguish provider APIs from NX consumer contracts. Run contract and collection checks in a sandbox.
4. Run python3 .nx/docs_check.py --base BASE_SHA from the product root with a trusted base commit. Review the result manually. Report applicability, paths, tests, owner and gaps in the PR. Repeat on follow-up changes.
