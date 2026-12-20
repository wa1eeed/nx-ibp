# Documentation lifecycle

English is the canonical language for new technical documentation, instructions, source comments, API definitions and release notes. Preserve localized UI strings and existing translations. During onboarding map existing files to the kit, identify gaps and translate incrementally without discarding requirements. Use a single canonical page per subject. Keep project documents outside generated .nx files.

Each page states audience, owner, status, applicable release, last verified commit or date, evidence path and next review trigger. Separate tutorials, task guides, technical references and decision rationale. Use relative links, runnable commands with expected outcomes, units, time zones and synthetic examples. Remove obsolete steps or redirect old links. Use the language-native documentation generator for exported symbols. Document invariants and reasons near the code.

| Trigger | Evidence to update in the same change |
|---|---|
| Setup, configuration, public behavior | README, configuration reference and Unreleased entry |
| Module boundary or dependency | Architecture map, ADR and dependency impacts |
| Schema, index or retention | ERD, dictionary, migration and recovery rehearsal |
| API or webhook | Contract, developer guide, error catalog, examples, collection and compatibility notes |
| Supplier change | Provider guide, version, mapping, sandbox tests and failure handling |
| Pricing or entitlement change | Plan matrix, billing examples, effective date and commercial approval |
| Deployment or incident procedure | Runbook, rollback criteria and verification evidence |

For each PR list touched docs or justify no impact. Ask the relevant owner to check accuracy. At release promote Unreleased entries to a dated version, link migration notes and verify against the shipped artifact. Do not claim operational success from a document. Publish only explicitly approved consumer material. Keep private diagrams, credentials, private routes, incident details and customer data out of public repositories. Apply the same distinction to public product repositories.
