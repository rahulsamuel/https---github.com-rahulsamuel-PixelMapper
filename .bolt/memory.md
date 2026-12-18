# Project memory

## Product intent & audience

- Next.js + Supabase app managing LED display devices in categories, with Signal Flow, Pixel Map workspace (LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, Rack Drawing), and a Projects tab (per-row JSON export/import, name search, rows-per-page, login prefetch spinner).
- Admin role: manages categories, products, Users tab with activity timelines and per-user controls.
- Freehand wiring: connected data/power segments; power shows tile counts with watts/amps (120/208 V); segments combinable into named lines; pixel load % per data line from LED Calculator config.
- **Monetization (implemented)**: Stripe subscriptions, two tiers — Basic $5.99/mo, Pro $9.99/mo. 7-day trial grace period for all new users with full access; trial enforced via DB policies (not just UI). Admin account bypasses plans. Paywall screen shows plan cards with Stripe card checkout.
- In-app cancel via Account page: access persists to end of paid period; same page allows resubscribe/upgrade.
- $2.99 listing fee removed entirely — product adding included with any plan; fee screens, fee dialogs, receipts language, and "free account" copy removed (old receipts still viewable).

## Brand personality & voice

- Professional, consistent terminology: "Equipment Category" (forms), "Categories" (rack sidebar), "Category" (admin table).
- Pricing copy references only the 7-day trial, never "free account".

## Visual design & UX direction

- Auth UX: "Please verify your email" screen blocks unverified users; login-screen spinner during prefetch.
- Category color coding with dots; device cards inherit category color; duplicate-color warnings.
- Technical Document: width-aware port labels; badges bold black on colored circle (short) or pill (long), on-screen and PDF.
- Rack Drawing: front/rear side-by-side sheet; realistic rails, screws, RU numbers; hover-only equipment labels; selection + collapsible right properties panel (editable name/IP, remove with confirmation); PNG export with names/IPs, color + B&W; RU-aware faceplate crop ratios.
- Equipment library sidebar: colored category headings with filter chips.
- Wiring badges: main on first tile, backup on last; circles vs pills; per-line auto colors from kind-specific palettes (12 colors, no repeats); delete via in-app confirmation dialog.
- **Subscription UX**: "Choose your plan" paywall screen with two plan cards; Account page shows plan, billing period end, Cancel button; admin Users rows show Plan badge (tier, admin-granted vs paid, trial days remaining, "No access") and a grant/revoke dropdown.

## Decisions, constraints & rationale

- Email verification in-app; no schema migrations while DB service unstable (historic note).
- Device Type vs Display Category intentionally separate.
- Activity log table with RLS (own events write, admin read all), payload size-limited.
- Rack Drawing scope: appearance/placement only (no cabling/power schedules); Single/Double-wide bays, RU presets 28/30/32U + custom, shrink warning.
- Half-tile matching: explicit admin "Half Tile Link" on half-tile product; size-based fallback only when no link; admin must link SA2.6 500x500 → ABSEN SA2.6 1000x500.
- Subscription grants: admin grants override paid plans (friends & family model).
- Trial/access enforcement done at DB policy level so it can't be bypassed client-side.
- Stripe webhook extended with subscription lifecycle events (created/updated/deleted) on existing endpoint.

## Open questions & assumptions

- Pending from user: two Stripe price IDs ($5.99 Basic, $9.99 Pro) to set as `STRIPE_PRICE_BASIC` / `STRIPE_PRICE_PRO` secrets — checkout is non-functional until then.
- Assumption: webhook endpoint already has subscription events enabled; user to confirm.
- Tier feature differentiation (what Pro includes beyond Basic) not yet defined — user said assistant's judgment is fine, may fine-tune later.
- Admin may still need to complete half-tile link assignments; other half/full products besides SA2.6 pending admin input.