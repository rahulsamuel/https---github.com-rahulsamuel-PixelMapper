# Project memory

## Product intent & audience

- Next.js app with Supabase auth; signup flow with email verification.
- Product manages LED display devices organized into categories, with a "Signal Flow" feature and a **Pixel Map workspace** (tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, plus Rack Drawing tool).
- Admin role: manages categories (including rack equipment categories / Equipment Library groups), products, and a Users tab with per-user activity timelines.
- Technical Document tab offers on-screen preview plus downloadable PDF of device layouts and wiring connections.
- **Rack Drawing**: professional AV rack documentation; current scope is rack appearance and equipment placement only (no cable connections/power wiring/cable schedules). Some equipment has IP addresses surfaced in UI and PNG exports.
- **Projects tab (implemented)**: per-row Export (full JSON backup, re-importable), name search, rows-per-page (5/10/20, default 5), login-screen spinner during prefetch (min 2s). Revisits may show cached list; refetches on sign-in.
- **Freehand wiring (implemented)**: draw connected data and power segments; power circuits show tile counts with watts/amps (120 V and 208 V); segments combinable into named lines via "Combine" bar when 2+ same-kind rows selected; row click toggles grid highlighting.
- Data-line rows surface **pixel load %** of one data port's capacity derived from the saved LED Calculator config (processor capacity, refresh rate, bit-depth, LED product resolution); >100% gets warning style; unavailable if calculator capacity unconfigured.

## Brand personality & voice

- Professional, consistent terminology: "Type" field renamed to **Equipment Category** (forms), **Categories** (rack sidebar), **Category** (admin table).

## Visual design & UX direction

- Auth UX: "Please verify your email" screen; unverified users blocked from the app.
- Category color coding: color dots; device cards inherit category color. Add Category dialog flags duplicate colors.
- Device form separates **Device Type** vs **Display Category** with helper text.
- Technical Document: width-aware port labels (long labels scale down); badges larger, bold black on colored badge (circle for short labels, pill for long); on-screen and PDF.
- **Rack Drawing**: front/rear views side by side as one sheet ("Front"/"Rear"); realistic rails, rack screws, RU numbers, bay separation; improved RU grid and drag feedback incl. cannot-fit states.
- Equipment images fill RU space without stretching/cropping; color-block fallback when Photos off or image missing; same on-screen and PNG.
- **RU-aware faceplate crop ratios** on upload (1U very wide, 2U moderately wide); legacy images keep old crop until replaced.
- **Hover-only equipment labels** (names/models) via overlay; must not block dragging.
- **Selection + collapsible right properties panel**: accent outline on select; panel shows preview, name, model/description, type, RU size, power, side, bay, IP; editable name/IP; remove with confirmation; live updates.
- PNG export always shows equipment name and IP; readable at 1U; works in color and B&W.
- Equipment library sidebar: colored category headings with clickable filter chips; category colors not editable per item.
- Post-login landing: **Projects** tab for all users; deep links take precedence.
- Wiring badges: short labels (A1, B1, P1) as perfect circles, longer as pills; canvas shows main label only; backup label only in preview. Backup badge on **last tile** of chain, main on first; both in exports.
- Label edit dialog (pencil icon): data lines have separate main/backup fields; power circuits single circuit-label field.
- **Per-line colors**: auto-picked from kind-specific palettes (data: blues/cyans/violets; power: ambers/oranges/reds), **12 stronger colors, no repeat until palette exhausted**; color persists to canvas badges/arrows, edit dialog, preview dots, PNG/composite exports. Pre-existing lines keep kind colors until edited; backup badge keeps its own color.
- Line delete via trashcan opens in-app confirmation dialog ("Remove data line / power circuit?"), not browser popup.

## Decisions, constraints & rationale

- Framework: Next.js; backend/database: Supabase.
- Email verification implemented in-app (signup email, resend, status check, redirect on unverified sign-in).
- No migrations/schema changes while DB service unstable; "database redundancy" plan cancelled by user.
- Device Type and Category intentionally separate for devices.
- Technical Document has separate on-screen vs PDF rendering, sharing label/badge behavior.
- Activity tracking: dedicated activity log table with RLS (users write own events, admins read all); payload size-limited.
- Rack Drawing: Single/Double-wide selector (Bay A/B); single blocked while Bay B occupied; height presets 28U/30U/32U + custom; shrink warning dialog; dimensions in project data; PNG export (color + B&W) with title block; older projects load single-wide.
- Properties panel scope: rename/remove only.
- **Half-tile matching (user decision)**: never guess which half-tile product belongs to which full-tile product. Products are explicitly linked — admin sets a "Half Tile Link" on a half-tile product pointing to its full-tile counterpart, stored in the product library. Calculator uses that link first, falling back to size-based matching only when no link exists. Admin must set the link on the SA2.6 500x500 product (targeting ABSEN SA2.6 1000x500) for results to be correct.

## Open questions & assumptions

- Assumption: admin will complete the half-tile link assignments; until then calculator falls back to size-based matching which may pick wrong products.
- Whether other half/full tile products besides SA2.6 need links — pending admin input.
- Assume only admins can edit product links (consistent with product management being admin-scoped).