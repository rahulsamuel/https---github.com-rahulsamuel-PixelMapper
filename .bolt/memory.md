# Project memory

## Product intent & audience

- Next.js + Supabase app managing LED display devices in categories, with Pixel Map workspace (LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, Rack Drawing), and a Projects tab (per-row JSON export/import, name search, rows-per-page, login prefetch spinner).
- In progress: combining **Signal Flow** and **A/V Designer** into a single A/V Designer tab — Signal Flow's left-side library/settings/behavior merged into A/V Designer's workspace. Assistant asked 3 clarifying questions (remove Signal Flow menu entry? full Signal Flow left panel in new tab? migrate existing diagrams?) with recommendation: one A/V Designer tab with Signal Flow library/controls on left and existing diagrams accessible inside it. User response pending — do not implement until confirmed.
- Sidebar tools section (Pixel Map, LED Calculator, Signal Flow, A/V Designer, etc.) hidden entirely when signed out; only Home and Login show. Tab visibility requires signed-in status, active access (trial or paid), and full browser refresh (or redeploy on live site).
- Admin role: manages categories, products, Users tab with activity timelines and per-user controls.
- Freehand wiring: connected data/power segments; power shows tile counts with watts/amps (120/208 V); segments combinable into named lines; pixel load % per data line from LED Calculator config.
- Monetization (implemented): Stripe subscriptions, Basic $5.99/mo, Pro $9.99/mo; 7-day trial grace period with full access, enforced via DB policies; admin bypasses plans; paywall screen with Stripe card checkout.
- In-app cancel via Account page: access persists to end of paid period; same page allows resubscribe/upgrade. Product adding included with any plan; old receipts viewable.
- Profile management: Account page edits display name/company (inline, 100-char limits), avatar upload (JPG/PNG/WebP, ≤2 MB, per-user private storage, initials fallback), password change with live checklist.
- Landing page testimonials section exists but hidden via `hidden` attribute until real customer data exists.

## Brand personality & voice

- Professional, consistent terminology: "Equipment Category" (forms), "Categories" (rack sidebar), "Category" (admin table).
- Pricing copy references only the 7-day trial, never "free account".
- No public placeholder/AI-generated social proof.

## Visual design & UX direction

- Auth UX: "Please verify your email" screen; login-screen spinner during prefetch.
- Category color coding with dots; device cards inherit color; duplicate-color warnings.
- Technical Document: width-aware port labels; badges bold black on colored circle (short) or pill (long), on-screen and PDF.
- Rack Drawing: front/rear side-by-side; realistic rails/screws/RU numbers; hover-only labels; collapsible right properties panel; PNG export (color + B&W); RU-aware faceplate crop ratios.
- Equipment library sidebar: colored category headings with filter chips.
- Wiring badges: main on first tile, backup on last; per-line auto colors from kind-specific 12-color palettes (no repeats); in-app delete confirmation.
- Subscription UX: "Choose your plan" paywall with two plan cards; Account page shows plan, billing period end, Cancel; admin Users rows show Plan badge and grant/revoke dropdown.
- Account profile UX: inline edit with save/cancel; camera badge on avatar; live password checklist with mismatch warning.

## Decisions, constraints & rationale

- Email verification in-app; no schema migrations while DB service unstable (historic note).
- Device Type vs Display Category intentionally separate.
- Activity log table with RLS (own events write, admin read all), payload size-limited.
- Rack Drawing scope: appearance/placement only; Single/Double-wide bays, RU presets 28/30/32U + custom, shrink warning.
- Half-tile matching: explicit admin "Half Tile Link"; size-based fallback only when no link; admin must link SA2.6 500x500 → ABSEN SA2.6 1000x500.
- Subscription grants: admin grants override paid plans; trial/access enforcement at DB policy level.
- Stripe webhook includes subscription lifecycle events (created/updated/deleted).
- Profile security: RLS scoped to own name/company/avatar; per-user storage folders; password change form intentionally stronger than signup rule.
- Testimonials section hidden (not deleted) for later swap-in.
- Sidebar visibility gating (auth + access) applies to all tool tabs.

## Open questions & assumptions

- **Signal Flow + A/V Designer merge:** awaiting user answers on (1) removing Signal Flow menu entry, (2) scope of Signal Flow left panel in combined tab, (3) whether existing Signal Flow diagrams migrate into A/V Designer.
- Pending from user: two Stripe price IDs for `STRIPE_PRICE_BASIC` / `STRIPE_PRICE_PRO` secrets — checkout non-functional until then.
- Assumption: webhook endpoint has subscription events enabled; user to confirm.
- Tier feature differentiation (Pro beyond Basic) not yet defined — assistant's judgment OK.
- Admin may need to complete half-tile link assignments beyond SA2.6.
- Password requirement mismatch between signup and change form may want aligning.
- Real customer testimonials needed; timing unknown.