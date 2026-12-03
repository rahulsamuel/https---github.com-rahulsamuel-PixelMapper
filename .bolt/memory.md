# Project memory

## Product intent & audience

- Next.js app with Supabase auth; includes a signup flow with email verification.
- Product involves managing devices organized into categories, with a "Signal Flow" feature for adding/configuring signals.
- Admin role exists with ability to add and manage categories.
- Includes a **Technical Document** tab with on-screen preview and downloadable PDF rendering of device layouts and data wiring connections.
- **Pixel Map workspace** has multiple tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, plus a **Rack Drawing** tool.
- Admin dashboard has a **Users** tab with user list and per-user activity visibility.
- Rack Drawing targets professional AV rack documentation; scope for current phase is rack appearance and equipment placement only (no cable connections, power wiring, or cable schedules).

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Auth UX includes a "Please verify your email" screen for unverified users; unverified users are blocked from the main app.
- Category system uses color coding: built-in and custom categories each have an assigned color.
- Device cards visually inherit their category's color across all surfaces: device form preview, admin device cards, Signal Flow sidebar, and placed devices.
- Add Category dialog shows feedback when a selected color is already in use.
- Device form distinguishes **Device Type** (technical kind) from **Display Category** (Signal Flow group) via purpose-labeled fields with descriptive helper text; device type names render in human-readable format.
- Technical Document device cards display width-aware port labels (long labels scale down, short labels stay larger); connection badges separated from port names — larger size, bold black text on colored badge; circle for short labels, rounded pill for long labels. Applies to on-screen preview and PDF.
- Admin Users tab shows total activity events and last-active columns; "View activity" opens a per-user timeline dialog merging visits, tool usage, project actions, and downloads chronologically with summary counts.
- **Rack Drawing**: front and rear rack views shown side by side simultaneously as one professional documentation sheet, clearly labeled "Front" / "Rear". Equipment placed on one side appears as a faded ghost in the other view. Realistic rack appearance: mounting rails, rack screws, RU numbers, stronger equipment boundaries, clear bay separation for double-wide racks. Equipment cards keep names/models readable; larger equipment visually distinct from 1U; improved RU grid and drag-and-drop feedback including cannot-fit states.

## Decisions, constraints & rationale

- Framework: Next.js. Backend/database: Supabase.
- Email verification system is implemented in-app (signup email, resend, status check, redirect on unverified sign-in, return-to-app after confirmation).
- No migrations or schema changes while the database service was unstable; a "database redundancy" plan was cancelled by the user.
- Category colors must be unique across all categories (built-in and custom); enforced in UI only.
- Device color is derived from its category color, not stored independently.
- **Device Type** and **Category** are intentionally separate concepts, kept distinct via labels/descriptions rather than merged.
- Technical Document has separate on-screen vs PDF rendering logic; both share the same label/badge behavior.
- **Activity tracking**: dedicated activity log table with RLS (users write own events, admins read all); records page visits, Pixel Map tab opens, project actions, downloads; payloads size-limited.
- **Rack Drawing (implemented)**: front/rear side-by-side as a shared sheet with shared rack sizing and bay data; Single/Double-wide selector — double-wide racks show Bay A and Bay B with independent equipment placement; switching to single is blocked while Bay B has equipment; height presets expanded to 28U/30U/32U plus custom height field; shrink warning dialog still protects equipment; rack width/height stored in project data; PNG export (color + B&W) renders front, rear, and both bays for double-wide with width/size in title block; older saved projects load as single-wide (backward compatible). Sidebar, equipment library, save flow unchanged; cables/power out of scope.
- Fixed bug during implementation: rack body element id missing bay suffix caused silent drop failures onto rack bodies.
- Typecheck, production build, and diagnostics all pass.

## Open questions & assumptions

- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether a database-level constraint for unique category colors is needed (currently UI-only).
- Whether existing device records with independently-stored colors need migration to match category color.
- Whether Technical Document preview and PDF rendering should be unified into a shared layout component.
- Whether activity tracking should capture finer-grained events (e.g., device/signal edits).
- Audience, branding, and broader visual direction still undefined.
- Rack Drawing: whether front/rear-only placement restrictions map cleanly onto double-wide bays (cable/power phase deferred); exact preset list behavior beyond added sizes.