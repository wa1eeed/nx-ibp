# Project context: IBP — insurance broker platform

Status: VERIFIED during NX Engineering Core onboarding, 2026-12-20, from repository
evidence at commit 0161656. Local project rules in `GUIDELINES.md` (project
constitution) take precedence where stricter; read it, `BLUEPRINT.md`,
`ROADMAP.md`, `DESIGN.md` and `docs/00-project-status.md` before any task.

## Product focus
Multi-tenant SaaS for Saudi insurance brokerages: sales/CRM, quotes and
underwriting (RFQ), issuance and finance core, service, claims, renewals,
documents, government verification, compliance, HR, client portal and
super-admin. Functionally complete per docs/00-project-status.md (phases 0-9,
ZATCA Fatoora phase 2, gap-audit P0-P2), deployed to staging via Coolify,
with ongoing security hardening. Production data stays in-Kingdom; dev and
tests use dummy data only.

## Verified repository facts
- Repository/branch/owner: github.com/wa1eeed/nx-ibp, main; NX onboarding on
  branch chore/nx-engineering-core. Core profile: ibp (12 skills selected).
- Stack and version: pnpm 9.15 monorepo, Node >=20; apps/web Next.js App
  Router + TypeScript + Tailwind, RTL ar/en; apps/api NestJS modules;
  packages/db Prisma + PostgreSQL; packages/shared types/RBAC matrix;
  Redis/BullMQ; S3-compatible storage via presigned URLs; Docker, k8s and
  Terraform under infra/.
- Key modules and source paths: apps/api/src/modules (auth, tenants, rbac,
  billing, clients, sales, production, service, claims, finance, documents,
  verification, reports, compliance, hr); apps/web/src (app, components,
  hooks, i18n, lib); schema in packages/db/prisma/schema.prisma.
- Business rules and actor roles: two-dimensional authorization — plan
  entitlements gate modules/limits, RBAC gates employee actions; every
  endpoint checks both. Separation of duties in approvals; issued policies
  cannot be reverted, only compensated. Money logic is deterministic.
- Tenant/security boundaries: every table carries indexed tenantId; every
  query is tenant-filtered from request context (Prisma middleware);
  isolation enforced in the authorization layer. Audit log for sensitive
  operations; encryption at rest/in transit; PDPL + NCA alignment;
  government integrations via sandbox in non-production.
- Data classification and allowed external services: insurance, identity and
  financial documents are sensitive; never send them to external models by
  default. Secrets only via environment variables (.env.example documents
  names). Production credentials and data never enter this repository.
- Local build/lint/test commands: pnpm install; pnpm infra:up (postgres +
  redis); pnpm db:generate / db:migrate / db:seed; pnpm dev; pnpm typecheck;
  pnpm build; pnpm lint. CI (.github/workflows/ci.yml) runs typecheck,
  production build and full e2e on an isolated ibp_test database; a separate
  security workflow exists. Status doc reports e2e 386/386 at last update —
  re-verify before relying on it.
- Deployment/migration/rollback process: staging on Coolify (compose with
  automatic migrations); production planned in-Kingdom. Migrations via
  Prisma (db:migrate:deploy). Rollback and release approval are owner
  decisions; no agent deploys to production.
- Current limitations and risks: production Lean KYB keys and agreement
  coverage pending per status doc; security hardening ongoing; independent
  security/regulatory review still required before production claims.
- Evidence references and date: README.md, GUIDELINES.md,
  docs/00-project-status.md, package.json, .github/workflows/ci.yml,
  verified 2026-12-20 at commit 0161656.
