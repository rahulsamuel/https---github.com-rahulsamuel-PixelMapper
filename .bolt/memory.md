# Project memory

## Product intent & audience

- Next.js app with Supabase auth; includes a signup flow with email verification.
- Product involves managing devices organized into categories, with a "Signal Flow" feature for adding/configuring signals.
- Admin role exists with ability to add and manage categories.
- Includes a **Technical Document** tab with on-screen preview and downloadable PDF rendering of device layouts and data wiring connections.
- **Pixel Map workspace** has multiple tabs: LED Grid, Wiring Diagram, Raster Map, Deliverables, Equipment, Test Video, Technical Document.
- Admin dashboard has a **Users** tab with user list and per-user activity visibility.
- Full audience and product scope still partially undefined.

## Brand personality & voice

- Not yet inferred.

## Visual design & UX direction

- Auth UX includes a "Please verify your email" screen for unverified users; unverified users are blocked from the main app.
- Category system uses color coding: built-in and custom categories each have an assigned color.
- Device cards visually inherit their category's color across all surfaces: device form preview, admin device cards, Signal Flow sidebar, and placed devices.
- Add Category dialog shows feedback when a selected color is already in use.
- Similar form patterns exist in both category dialog and cable dialog.
- Device form distinguishes **Device Type** (technical kind) from **Display Category** (Signal Flow group) via purpose-labeled fields with descriptive helper text; device type names render in human-readable format.
- Technical Document device cards display port labels; labels should be width-aware — long labels scale down to fit, short labels remain larger for readability. Connection badges are visually separated from port names. Applies to both on-screen preview and PDF download.
- Connection badges (e.g., green markers beside devices) must be clearly visible: larger size, bold black text on colored badge for strong contrast. Short labels render as circles; longer labels render as rounded pills. Applies to both on-screen preview and PDF.
- Admin Users tab shows columns for total activity events and last-active timestamp per user; a "View activity" button opens a per-user timeline dialog merging visits, tool usage, project actions, and downloads in chronological order with summary counts up top.

## Decisions, constraints & rationale

- Framework: Next.js. Backend/database: Supabase.
- Email verification system is implemented in-app (signup email, resend, status check, redirect on unverified sign-in, return-to-app after confirmation).
- No migrations or schema changes were applied while the database service was unstable; a previous "database redundancy" plan was cancelled by the user.
- Category colors must be unique across all categories (built-in and custom); admins cannot create a category with a color already assigned.
- Device color is derived from its category color, not stored independently; category selection in any flow (including Add Signal Flow) propagates the category color to the device.
- Existing active categories had no duplicate colors at time of implementation.
- **Device Type** and **Category** are intentionally separate concepts, not redundant: Device Type = technical device kind (e.g., Matrix Router, LED Processor, Media Server); Category = Signal Flow display group (e.g., Video Routing, LED Processors, custom). A device type can belong to any category. Decision: keep both fields, clarify distinction via labels/descriptions rather than merge.
- Technical Document has separate rendering logic for on-screen preview vs PDF; both were updated to share the same port-label readability and connection-badge visibility behavior.
- Port labels use flexible/width-aware sizing rather than fixed character limits; PDF labels scale font size down only when exceeding card width.
- Connection badges were previously using small white text on small colored circles, causing poor visibility. Fixed: enlarged badges, bold black text for contrast, circle for short labels / rounded pill for long labels.
- **Activity tracking**: a dedicated activity log table stores signed-in-user events with RLS (users write only own events; admins read all). Events recorded: page visits, Pixel Map workspace tab opens, project actions (open/new/save), downloads. Event payloads are size-limited. Previously only download snapshots were saved, causing user activity counts to show zero.
- Typecheck, production build, and diagnostics all pass.

## Open questions & assumptions

- Supabase provider "email confirmation" must be confirmed enabled; app code expects it.
- Exact env var names and client setup details not yet captured.
- Whether a database-level constraint for unique category colors is needed (currently enforced in UI only).
- Whether existing device records with independently-stored colors need migration to match their category color.
- Whether Technical Document preview and PDF rendering should be further unified into a single shared layout component to avoid divergence.
- Whether activity tracking should capture finer-grained events (e.g., device/signal edits) beyond page visits and tool tabs.
- Audience, branding, and broader visual direction still undefined.