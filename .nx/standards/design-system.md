# NX design system

New NX surfaces start with Tajawal, semantic colors, logical spacing, visible focus and reduced motion. Use licensed font files and test fallbacks. Existing product rules take precedence for identity. Record differences and seek a decision before migration. Escalate conflicts with mandatory accessibility requirements.

The Core design/foundation.css is opt-in web source. Inspect the product stack before adapting tokens. Keep shared semantics, product themes and platform controls separate. Never load web UI into native apps by assumption. Preserve one compatible component family. Prefer existing code over a new dependency.

Test keyboard, screen readers, zoom, RTL and LTR at narrow and wide widths. Include mixed identifiers, long names, denied access, empty, stale, failure and recovery states. Bind agent activity to dated events and display missing telemetry as unknown. Give every animated view a text equivalent.

For reuse record component, owner, context, license, version, source, sanitized example, accessibility results, measured impact and rollback in a reviewed ADR. Retire superseded variants with migration notes. Never transfer customer data or proprietary product assets into shared examples.
