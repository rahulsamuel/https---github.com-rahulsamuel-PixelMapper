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
- **Projects tab (implemented)**: per-row Export button (full JSON backup, re-importable: pixel map, signal flow, Power & Data, Rack Drawing, Pre-Visual, Hardware List, Technical Document, Test Video presets), search bar filtering by project name, rows-per-page filter (5/10/20, default 5), and a login-screen spinner while the projects list prefetches (minimum 2 seconds).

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
- **RU-aware faceplate crops**: upload crop ratio is RU-aware (1U very wide, 2U moderately wide); legacy images keep old crop until replaced.
- **Hover-only equipment labels**: names/models hidden by default, shown in overlay on hover; must not interfere with dragging.
- **Equipment selection + collapsible right properties panel**: click selects (accent outline); panel shows preview, name, model/description, type, RU size, power, side, bay, IP; editable name and IP; remove has confirmation; updates live.
- **PNG export labels**: downloaded PNGs always show equipment name and IP; readable at 1U, works in color and B&W.
- **Equipment library sidebar**: groups items under colored category headings with clickable filter chips; category colors are not editable per item.
- **Post-login landing (implemented)**: every signed-in user lands on the **Projects** tab across all entry points; deep links still take precedence.
- **Login spinner (implemented)**: after sign-in, full-screen spinner covers the login screen while the projects list is prefetched in the background; navigation happens after both the minimum 2 seconds and the fetch complete, so the list is ready on landing.
- **Projects list (implemented)**: search bar at top of the list (always visible, filters by name as you type); rows-per-page selector (5/10/20, default 5); changing it resets to page 1; "Showing X-Y of Z" reflects the filtered list.
- **Projects list caching**: revisits can show cached data (instant tab return); list refetches on sign-in. User preference on always-fresh fetching not yet stated.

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
- **Equipment image proportions**: fix crop ratio at upload time (RU-aware) rather than stretching in the rack.
- **Equipment categories (implemented, confirmed)**: six starter categories seeded (Processor, Power, Network, Utility, Media, Other); admin can add, rename, and recolor; renaming/recoloring updates all items. Unique category colors enforced in form **and at DB level** (case-insensitive). Category deletion prevented while in use. All 42 existing items auto-mapped; old type labels kept as display fallback. Category/equipment DB writes restricted to admins (RLS tightened).
- **Export project (resolved & implemented)**: full JSON backup per project, re-importable later, covering pixel map data, signal flow, rack drawings, LED calculator, Power & Data, and all saved tabs; button placed on each project row. Known limitation: uploaded images (logo, section screenshots) live in file storage and are not bundled.
- **Login spinner (resolved)**: spinner stays on the login screen while the projects list itself loads in the background; 2-second minimum. Sign-in flow updated to return the user's id for the prefetch.
- **Projects sorting (resolved)**: keep current last-updated ordering; no sort dropdown; no last-opened tracker.

## Open questions & assumptions

- Export currently excludes file-storage assets (uploaded images); whether a bundle-with-images step is wanted is unasked.
- User hasn't responded on the cached-projects-list behavior (instant cached revisit vs. always fetch fresh).
- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether existing device records with independently-stored colors need migration to match category color.
- Whether Technical Document preview and PDF rendering are fully aligned in edge cases (was under review).