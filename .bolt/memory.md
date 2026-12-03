# Project memory

## Product intent & audience

- Next.js app with Supabase auth; includes a signup flow with email verification.
- Product involves managing devices organized into categories, with a "Signal Flow" feature for adding/configuring signals.
- Admin role exists with ability to add and manage categories.
- Includes a **Technical Document** tab with on-screen preview and downloadable PDF rendering of device layouts and data wiring connections.
- **Pixel Map workspace** has multiple tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, plus a **Rack Drawing** tool.
- Admin dashboard has a **Users** tab with user list and per-user activity visibility.
- Rack Drawing targets professional AV rack documentation; current phase scope is rack appearance and equipment placement only (no cable connections, power wiring, or cable schedules).
- Some rack equipment has IP addresses that should surface in the rack documentation UI.

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Auth UX includes a "Please verify your email" screen for unverified users; unverified users are blocked from the main app.
- Category system uses color coding: built-in and custom categories each have an assigned color; device cards inherit their category's color across all surfaces.
- Add Category dialog shows feedback when a selected color is already in use.
- Device form distinguishes **Device Type** (technical kind) from **Display Category** (Signal Flow group) via purpose-labeled fields with helper text.
- Technical Document device cards display width-aware port labels (long labels scale down); connection badges are larger, bold black text on colored badge (circle for short labels, pill for long). Applies to on-screen preview and PDF.
- Admin Users tab shows total activity events and last-active columns; "View activity" opens a per-user chronological timeline dialog with summary counts.
- **Rack Drawing**: front and rear rack views side by side as one professional documentation sheet, labeled "Front" / "Rear". Realistic rack appearance: mounting rails, rack screws, RU numbers, clear bay separation; improved RU grid and drag-and-drop feedback including cannot-fit states.
- **Rack equipment image fitting (planned fix)**: images must fit rack-unit space without stretching/cropping, preserve real proportions, align to rails with consistent spacing; larger equipment visually larger than 1U; color-block style retained when Photos off or image missing; same treatment on-screen and in PNG export.
- **Hover-only equipment labels (confirmed decision)**: names/models hidden by default, shown only in a clean overlay on mouse hover over the equipment; works across front/rear and both bays; hover must not interfere with dragging; properties panel serves as the non-hover place to read details.
- **Equipment selection + collapsible right properties panel (confirmed decisions)**: click selects equipment (accent outline, independent per front/rear/Bay A/Bay B); clicking equipment auto-opens/reopens the panel for that item; panel actions are **rename and remove only** (no RU/side/bay editing from panel); remove has a confirmation step and clears selection; double-click rename retained; panel shows preview, name, model/description, type, RU size, power, side, bay, position, and **IP address when present**; empty state when nothing selected; visible collapse button and reopen control; front/rear views stay visible while open; panel updates live after move/rename/remove/bay change.

## Decisions, constraints & rationale

- Framework: Next.js. Backend/database: Supabase.
- Email verification system is implemented in-app (signup email, resend, status check, redirect on unverified sign-in, return-to-app after confirmation).
- No migrations or schema changes while the database service was unstable; a "database redundancy" plan was cancelled by the user.
- Category colors must be unique across all categories; enforced in UI only. Device color is derived from its category color.
- **Device Type** and **Category** are intentionally separate concepts.
- Technical Document has separate on-screen vs PDF rendering logic sharing the same label/badge behavior.
- **Activity tracking**: dedicated activity log table with RLS (users write own events, admins read all); records page visits, Pixel Map tab opens, project actions, downloads; payloads size-limited.
- **Rack Drawing (implemented)**: front/rear side-by-side shared sheet with shared rack sizing/bay data; Single/Double-wide selector (Bay A / Bay B independent placement); switching to single blocked while Bay B has equipment; height presets 28U/30U/32U plus custom height; shrink warning dialog protects equipment; rack width/height stored in project data; PNG export (color + B&W) renders front, rear, and both bays with width/size in title block; older projects load as single-wide (backward compatible). Cables/power out of scope.
- **Properties panel scope decided**: rename/remove only; user declined editing RU position/side/bay from the panel; IP address added to displayed details.
- IP address must persist through save/reopen and export wherever equipment info is maintained.

## Open questions & assumptions

- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether a database-level constraint for unique category colors is needed (currently UI-only).
- Whether existing device records with independently-stored colors need migration to match category color.
- Whether Technical Document preview and PDF rendering should be unified into a shared layout component.
- Whether activity tracking should capture finer-grained events (e.g., device/signal edits).
- **IP address storage scope (asked, unresolved)**: shared per equipment library entry vs. per placed equipment item; per-placement likely more flexible (multiple identical units may have different IPs).
- Audience, branding, and broader visual direction still undefined.
- Whether double-wide bay placement restrictions need refinement for front/rear (cable/power phase deferred).