# Project memory

## Product intent & audience

- Next.js app with Supabase auth; includes a signup flow with email verification.
- Product involves managing devices organized into categories, with a "Signal Flow" feature for adding/configuring signals.
- Admin role exists with ability to add and manage categories; now being extended so admins also manage **rack equipment categories** (Equipment Library groups) with add/rename capability.
- Includes a **Technical Document** tab with on-screen preview and downloadable PDF rendering of device layouts and data wiring connections.
- **Pixel Map workspace** has multiple tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, plus a **Rack Drawing** tool.
- Admin dashboard has a **Users** tab with user list and per-user activity visibility.
- Rack Drawing targets professional AV rack documentation; current phase scope is rack appearance and equipment placement only (no cable connections, power wiring, or cable schedules).
- Some rack equipment has IP addresses that must surface in the rack documentation UI and in PNG exports.

## Brand personality & voice

- Terminology is being made professional and consistent: "Type" in the add-equipment form is being renamed to **Category**; recommended labels are **Equipment Category** (forms), **Categories** (rack sidebar), **Category** (admin table).

## Visual design & UX direction

- Auth UX includes a "Please verify your email" screen for unverified users; unverified users are blocked from the main app.
- Category system uses color coding: built-in and custom categories each have an assigned color; device cards inherit their category's color across all surfaces.
- Add Category dialog shows feedback when a selected color is already in use.
- Device form distinguishes **Device Type** (technical kind) from **Display Category** (Signal Flow group) via purpose-labeled fields with helper text.
- Technical Document device cards display width-aware port labels (long labels scale down); connection badges are larger, bold black text on colored badge (circle for short labels, pill for long). Applies to on-screen preview and PDF.
- Admin Users tab shows total activity events and last-active columns; "View activity" opens a per-user chronological timeline dialog with summary counts.
- **Rack Drawing**: front and rear rack views side by side as one professional documentation sheet, labeled "Front" / "Rear". Realistic rack appearance: mounting rails, rack screws, RU numbers, clear bay separation; improved RU grid and drag-and-drop feedback including cannot-fit states.
- **Equipment image fitting**: images must fill rack-unit space without stretching/cropping, preserve real proportions; color-block style retained when Photos off or image missing; same treatment on-screen and in PNG export.
- **RU-aware faceplate crops**: upload crop ratio is RU-aware (1U very wide, 2U moderately wide, larger scale naturally); RU value wired from form into crop component; legacy images keep old crop until replaced.
- **Hover-only equipment labels**: names/models hidden by default, shown in overlay on hover; must not interfere with dragging.
- **Equipment selection + collapsible right properties panel**: click selects (accent outline, independent per front/rear/bay); panel shows preview, name, model/description, type, RU size, power, side, bay, IP; editable name and IP; remove has confirmation; panel updates live.
- **PNG export labels**: downloaded PNGs always show equipment name and IP; label must not obscure faceplate, readable at 1U, works in color and B&W.

## Decisions, constraints & rationale

- Framework: Next.js. Backend/database: Supabase.
- Email verification system implemented in-app (signup email, resend, status check, redirect on unverified sign-in).
- No migrations or schema changes while the database service was unstable; a "database redundancy" plan was cancelled by the user.
- Category colors must be unique across all categories; enforced in UI only. Device color is derived from its category color.
- **Device Type** and **Category** are intentionally separate concepts (for devices).
- Technical Document has separate on-screen vs PDF rendering logic sharing the same label/badge behavior.
- **Activity tracking**: dedicated activity log table with RLS (users write own events, admins read all); payload size-limited.
- **Rack Drawing (implemented)**: front/rear side-by-side shared sheet; Single/Double-wide selector (Bay A/Bay B); single blocked while Bay B has equipment; height presets 28U/30U/32U plus custom; shrink warning dialog; width/height stored in project data; PNG export (color + B&W) with title block; older projects load as single-wide. Cables/power out of scope.
- **Properties panel scope decided**: rename/remove only (plus IP editing); no RU/side/bay editing from panel.
- **IP address is per placed equipment item** (confirmed): entered in properties panel, not the library.
- **PNG export must display name and IP** for every equipment item; saved rack data preserves names/IPs through save/reload and export.
- **Equipment image proportions**: fix crop ratio at upload time (RU-aware) rather than stretching in the rack.
- **Equipment library categories (in progress)**: user requested the rack equipment library group into categories with admin add capability; existing "Type" field renamed to Category for professionalism. Recommendation made: keep existing categories (Processor, Power, Network, Utility, Media, Other), admin adds/renames with name + color, deletion prevented while equipment uses a category. Awaiting user confirmation on these points.

## Open questions & assumptions

- Awaiting user answers on equipment categories: keep existing set? name + color per category? manage from Equipment Library page? archive vs reassign-before-delete?
- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether a database-level constraint for unique category colors is needed (currently UI-only).
- Whether existing device records with independently-stored colors need migration to match category color.
- Whether Technical Document preview and PDF rendering should be unified into a shared layout component.
- Whether activity tracking should capture finer-grained events.
- Whether IP input should be validated as a proper IP address format.
- Audience, branding, and broader visual direction still undefined.
- Whether legacy equipment photos should be batch-migrated to RU-aware crops instead of manual replacement.