# Project memory

## Product intent & audience

- Next.js app with Supabase auth; includes a signup flow with email verification.
- Product involves managing devices organized into categories, with a "Signal Flow" feature for adding/configuring signals.
- Admin role exists with ability to add and manage categories; admins also manage **rack equipment categories** (Equipment Library groups) with add/edit capability.
- Includes a **Technical Document** tab with on-screen preview and downloadable PDF rendering of device layouts and data wiring connections.
- **Pixel Map workspace** has multiple tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document, plus a **Rack Drawing** tool.
- Admin dashboard has a **Users** tab with user list and per-user activity visibility.
- Rack Drawing targets professional AV rack documentation; current phase scope is rack appearance and equipment placement only (no cable connections, power wiring, or cable schedules).
- Some rack equipment has IP addresses that must surface in the rack documentation UI and in PNG exports.
- **Projects tab enhancements (in progress)**: export project button, rows-per-page filter (5/10/20, default 5) on top of existing pagination, and a 2-second loading spinner on the login screen before redirecting to Projects.

## Brand personality & voice

- Terminology is professional and consistent: the old "Type" field is now **Equipment Category** (forms), **Categories** (rack sidebar), **Category** (admin table).

## Visual design & UX direction

- Auth UX includes a "Please verify your email" screen for unverified users; unverified users are blocked from the main app.
- Category system uses color coding: categories each have an assigned color shown as color dots; device cards inherit their category's color across all surfaces.
- Add Category dialog shows feedback when a selected color is already in use.
- Device form distinguishes **Device Type** (technical kind) from **Display Category** (Signal Flow group) via purpose-labeled fields with helper text.
- Technical Document device cards display width-aware port labels (long labels scale down); connection badges are larger, bold black text on colored badge (circle for short labels, pill for long). Applies to on-screen preview and PDF.
- Admin Users tab shows total activity events and last-active columns; "View activity" opens a per-user chronological timeline dialog with summary counts.
- **Rack Drawing**: front and rear rack views side by side as one professional documentation sheet, labeled "Front" / "Rear". Realistic rack appearance: mounting rails, rack screws, RU numbers, clear bay separation; improved RU grid and drag-and-drop feedback including cannot-fit states.
- **Equipment image fitting**: images must fill rack-unit space without stretching/cropping, preserve real proportions; color-block style retained when Photos off or image missing; same treatment on-screen and in PNG export.
- **RU-aware faceplate crops**: upload crop ratio is RU-aware (1U very wide, 2U moderately wide); RU value wired from form into crop component; legacy images keep old crop until replaced.
- **Hover-only equipment labels**: names/models hidden by default, shown in overlay on hover; must not interfere with dragging.
- **Equipment selection + collapsible right properties panel**: click selects (accent outline, independent per front/rear/bay); panel shows preview, name, model/description, type, RU size, power, side, bay, IP; editable name and IP; remove has confirmation; panel updates live.
- **PNG export labels**: downloaded PNGs always show equipment name and IP; label must not obscure faceplate, readable at 1U, works in color and B&W.
- **Equipment library sidebar**: groups items under colored category headings with clickable filter chips, driven by managed categories; category colors are not editable per item.
- **Post-login landing (implemented)**: every signed-in user, including admins, lands on the **Projects** tab. Applied across all entry points (login, signup, email verification, password reset). Deep links to specific pages still take precedence.
- **Login spinner (planned)**: 2-second loading wheel on the login screen after sign-in before redirecting to Projects; exact trigger semantics clarified with user (see open questions).
- **Projects pagination UX (planned)**: rows-per-page selector with options 5/10/20, default 5; export button placement TBD per row vs. open project.

## Decisions, constraints & rationale

- Framework: Next.js. Backend/database: Supabase.
- Email verification system implemented in-app (signup email, resend, status check, redirect on unverified sign-in).
- No migrations or schema changes while the database service was unstable; a "database redundancy" plan was cancelled by the user.
- **Device Type** and **Category** are intentionally separate concepts (for devices).
- Technical Document has separate on-screen vs PDF rendering logic sharing the same label/badge behavior.
- **Activity tracking**: dedicated activity log table with RLS (users write own events, admins read all); payload size-limited.
- **Rack Drawing (implemented)**: front/rear side-by-side shared sheet; Single/Double-wide selector (Bay A/Bay B); single blocked while Bay B has equipment; height presets 28U/30U/32U plus custom; shrink warning dialog; width/height stored in project data; PNG export (color + B&W) with title block; older projects load as single-wide. Cables/power out of scope.
- **Properties panel scope decided**: rename/remove only (plus IP editing); no RU/side/bay editing from panel.
- **IP address is per placed equipment item** (confirmed): entered in properties panel, not the library.
- **PNG export must display name and IP** for every equipment item; saved rack data preserves names/IPs through save/reload and export.
- **Equipment image proportions**: fix crop ratio at upload time (RU-aware) rather than stretching in the rack.
- **Equipment categories (implemented, confirmed)**: six starter categories seeded (Processor, Power, Network, Utility, Media, Other); admin can add, rename, and recolor categories; renaming/recoloring updates all items in the category. Unique category colors enforced both in the form **and at the database level** (case-insensitive). Category deletion prevented while equipment uses it; equipment is moved by editing the item and picking a new category. All 42 existing equipment items auto-mapped; old type labels kept as display fallback for saved rack drawings. Category/equipment DB writes restricted to admins (RLS tightened). Existing equipment keeps its old field for compatibility.
- **Login redirect (implemented)**: post-login redirect previously differed by role; now uniformly points to Projects across all entry points. Preserves redirect-to-intended-page behavior for deep links.
- **Projects data model (known)**: projects store created-at and last-updated timestamps; the list is currently sorted by last updated. "Most recently accessed" ordering would require adding a last-opened tracker.

## Open questions & assumptions

- **Export project**: awaiting user answers — exported file contents (full JSON backup re-importable vs. metadata only) and button placement (per project row vs. currently open project).
- **Login spinner**: confirmed assumption is 2s delay post-sign-in before navigating; alternative interpretation (spinner while projects list loads) asked but unresolved.
- **Projects sorting**: asked whether a sort dropdown (last added / most recent accessed / last updated) is wanted beyond the rows-per-page filter; "most recently accessed" needs a new last-opened field.
- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether existing device records with independently-stored colors need migration to match category color.
- Whether Technical Document preview and PDF rendering …