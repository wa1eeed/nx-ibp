---
name: nx-frontend-design
description: Build distinctive, usable NX frontends; use for new screens, visual redesign, design tokens, dashboards and customer journeys.
license: Apache-2.0
---

# NX frontend design — adapted from Anthropic frontend-design
Read NX engineering and quality standards. Fit the real product, audience, purpose and content; avoid copying other software interfaces or imposing a novel style on an established design system.

## Workflow
1. Inspect existing UI, design tokens and product context. Confirm what the screen lets its intended audience accomplish. Use Tajawal and Arabic RTL where appropriate to the approved NX product identity.
2. Prepare a compact visual design plan: named palette, type hierarchy, spacing, grid/reading order, interaction and mobile behavior. Maintain approved tokens unless a redesign is explicitly scoped.
3. Review whether design decisions express this product's subject matter or merely repeat generic template conventions. Prefer structure that communicates content over filler labels, redundant cards and ornamental numbering. Choose only meaningful animation, honor reduced motion.
4. Implement with existing components and realistic data states. Use concise, clear labels and explicit actions. Preserve keyboard focus, accessible contrast, loading/error/empty states and responsive RTL where required.
5. Inspect actual rendered screens at relevant viewport sizes where permitted. Verify behavior, consistency, alignment and clipping; record evidence and remaining tests. Do not claim visual inspection unless performed.

Changes from upstream: adapted to NX identity, accessibility, existing design systems, localization and review gates; no blanket new visual identity or broad tooling privileges. See LICENSE.txt and UPSTREAM.md.
