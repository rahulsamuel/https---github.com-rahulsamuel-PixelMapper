# Project memory

## Product intent & audience

- Next.js app with Supabase auth; includes a signup flow with email verification.
- Product involves managing devices organized into categories, with a "Signal Flow" feature for adding/configuring signals.
- Admin role exists with ability to add and manage categories.
- Includes a **Technical Document** tab with on-screen preview and downloadable PDF rendering of device layouts and data wiring connections.
- **Pixel Map workspace** has multiple tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, plus a **Rack Drawing** tool.
- Admin dashboard has a **Users** tab with user list and per-user activity visibility.
- Rack Drawing targets professional AV rack documentation; current phase scope is rack appearance and equipment placement only (no cable connections, power wiring, or cable schedules).
- Some rack equipment has IP addresses that must surface in the rack documentation UI and in PNG exports.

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
- **Equipment image fitting**: images must fill rack-unit space without stretching/cropping or appearing squished, preserve real proportions, align to rails with consistent spacing; larger equipment visually larger than 1U; color-block style retained when Photos off or image missing; same treatment on-screen and in PNG export.
- **RU-aware faceplate crops (fix for squished equipment)**: the root cause of the squashed look was a fixed 1.5:1 upload crop while real faceplates are wider; correct ratio depends on rack height. Equipment photo upload crop is now RU-aware — 1U gets a very wide faceplate crop, 2U a moderately wide crop, larger units scale naturally without distortion; the RU value is wired from the form into the crop component. Browser image sizing is fully intrinsic so it cannot distort the equipment. Existing library images keep their old crop until replaced.
- **Hover-only equipment labels**: names/models hidden by default, shown in a clean overlay on hover over equipment; works across front/rear and both bays; hover must not interfere with dragging; properties panel is the non-hover place to read details.
- **Equipment selection + collapsible right properties panel**: click selects equipment (accent outline, independent per front/rear/Bay A/Bay B); clicking auto-opens/reopens the panel for that item; panel shows preview, name, model/description, type, RU size, power, side, bay, position, and IP address when present; empty state when nothing selected; visible collapse button and reopen control; front/rear views stay visible while open; panel updates live after move/rename/remove/bay change.
- **Editable details in properties panel**: equipment name and per-item IP address are editable fields (add/change/clear); remove has confirmation and clears selection; double-click rename retained; no RU/side/bay editing from panel.
- **PNG export labels**: downloaded PNGs always show equipment name (unlike the idle rack view) and the IP address below/beside it; label area must not obscure the faceplate, stays readable for 1U and larger, works in both color and B&W exports.

## Decisions, constraints & rationale

- Framework: Next.js. Backend/database: Supabase.
- Email verification system is implemented in-app (signup email, resend, status check, redirect on unverified sign-in, return-to-app after confirmation).
- No migrations or schema changes while the database service was unstable; a "database redundancy" plan was cancelled by the user.
- Category colors must be unique across all categories; enforced in UI only. Device color is derived from its category color.
- **Device Type** and **Category** are intentionally separate concepts.
- Technical Document has separate on-screen vs PDF rendering logic sharing the same label/badge behavior.
- **Activity tracking**: dedicated activity log table with RLS (users write own events, admins read all); records page visits, Pixel Map tab opens, project actions, downloads; payloads size-limited.
- **Rack Drawing (implemented)**: front/rear side-by-side shared sheet with shared rack sizing/bay data; Single/Double-wide selector (Bay A / Bay B independent placement); switching to single blocked while Bay B has equipment; height presets 28U/30U/32U plus custom height; shrink warning dialog protects equipment; rack width/height stored in project data; PNG export (color + B&W) renders front, rear, and both bays with width/size in title block; older projects load as single-wide (backward compatible). Cables/power out of scope.
- **Properties panel scope decided**: rename/remove only (plus IP editing); user declined editing RU position/side/bay from the panel.
- **IP address is per placed equipment item** (confirmed): two identical devices can have different IPs; entered/edited in the properties panel, not the library.
- **PNG export must display name and IP** for every equipment item (confirmed requirement); saved rack data preserves names and IPs through save/reload and export.
- **Equipment image proportions**: fix crop ratio at upload time (RU-aware) rather than stretching in the rack; old uploads must be re-cropped by replacing images in the equipment library.

## Open questions & assumptions

- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether a database-level constraint for unique category colors is needed (currently UI-only).
- Whether existing device records with independently-stored colors need migration to match category color.
- Whether Technical Document preview and PDF rendering should be unified into a shared layout component.
- Whether activity tracking should capture finer-grained events (e.g., device/signal edits).
- Whether IP input should be validated as a proper IP address format in the properties panel.
- Audience, branding, and broader visual direction still undefined.
- Whether double-wide bay placement restrictions need refinement for front/rear (cable/power phase deferred).
- Whether legacy equipment photos should be batch-migrated to the new RU-aware crops instead of manual replacement.