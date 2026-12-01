/*
# Create detailed user activity events

1. Summary
   Add a durable activity timeline for signed-in users so administrators can understand how the web app is being used. The existing pixel-map snapshot table remains responsible for downloadable map artifacts; this table records the broader user journey and feature usage.

2. New table: `user_activity_events`
   - `id` (uuid): unique event identifier.
   - `user_id` (uuid): signed-in user who performed the activity, linked to `users`.
   - `event_type` (text): stable event category such as `page_view`, `tab_view`, `project_open`, `project_save`, or `download`.
   - `event_name` (text): administrator-friendly label for the event.
   - `page_path` (text): application path where the event occurred.
   - `session_id` (text): browser session grouping identifier supplied by the application.
   - `event_data` (jsonb): bounded event details such as project name, selected tab, screen name, and export type.
   - `ip_address` (text): server-observed client address for administrator diagnostics.
   - `created_at` (timestamptz): server-generated event time.

3. Security
   - Enable row-level security on `user_activity_events`.
   - Authenticated users may insert only events attributed to their own `auth.uid()`.
   - Administrators may read all activity using immutable `app_metadata.is_admin`.
   - Users may read, update, or delete only their own rows when the corresponding grants are used; the application currently grants only the insert path to users and the select path to authenticated administrators.
   - Anonymous clients receive no access.

4. Performance and safety
   - Add a composite index for a user's newest activity first.
   - Add a timestamp index for the administrator's newest activity view.
   - Enforce bounded text lengths and a non-null event payload.
   - No existing tables, columns, or records are changed.
*/

CREATE TABLE IF NOT EXISTS public.user_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (char_length(event_type) BETWEEN 1 AND 50),
  event_name text NOT NULL CHECK (char_length(event_name) BETWEEN 1 AND 120),
  page_path text CHECK (page_path IS NULL OR char_length(page_path) <= 200),
  session_id text CHECK (session_id IS NULL OR char_length(session_id) <= 100),
  event_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text CHECK (ip_address IS NULL OR char_length(ip_address) <= 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_activity_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS user_activity_events_user_created_idx
  ON public.user_activity_events (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS user_activity_events_created_idx
  ON public.user_activity_events (created_at DESC);

GRANT SELECT, INSERT ON public.user_activity_events TO authenticated;

DROP POLICY IF EXISTS "Admins can read all activity events" ON public.user_activity_events;
CREATE POLICY "Admins can read all activity events"
ON public.user_activity_events FOR SELECT
TO authenticated
USING (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text);

DROP POLICY IF EXISTS "Users can insert own activity events" ON public.user_activity_events;
CREATE POLICY "Users can insert own activity events"
ON public.user_activity_events FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own activity events" ON public.user_activity_events;
CREATE POLICY "Users can update own activity events"
ON public.user_activity_events FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own activity events" ON public.user_activity_events;
CREATE POLICY "Users can delete own activity events"
ON public.user_activity_events FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

REVOKE ALL ON public.user_activity_events FROM anon;
REVOKE UPDATE, DELETE ON public.user_activity_events FROM authenticated;
GRANT SELECT, INSERT ON public.user_activity_events TO authenticated;
