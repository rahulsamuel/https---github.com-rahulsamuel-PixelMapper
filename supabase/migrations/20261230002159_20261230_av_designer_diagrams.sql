/*
# A/V Designer diagrams + new tab key

1. New Tables
- `av_designer_diagrams`
  - `id` (uuid, primary key)
  - `project_id` (uuid, FK to pixel_map_projects, ON DELETE CASCADE) — one diagram per project
  - `user_id` (uuid, FK to users, ON DELETE CASCADE — the diagram owner)
  - `diagram_name` (text, default 'Untitled A/V Design')
  - `diagram_data` (jsonb — devices, cables, next id counter, saved label state)
  - `created_at` / `updated_at` (timestamptz)
  - UNIQUE (project_id)

2. Modified tables
- `project_tab_identifiers`: the tab_key CHECK constraint now also allows 'av_designer'
  (constraint dropped and recreated; no data is touched).
- `set_tab_visibility` function: allowlist now also includes 'av_designer' so admins can
  show/hide the new tab like every other tool tab.

3. Security
- RLS enabled on `av_designer_diagrams`.
- SELECT/UPDATE: owner of the diagram OR collaborator of the parent project
  (reuses project_collaborators, same model as signal_flow_diagrams).
- INSERT: only the project owner. DELETE: owner only.
- Grants: SELECT, INSERT, UPDATE, DELETE to authenticated only.

4. Notes
- Behaviour and policies intentionally mirror signal_flow_diagrams.
- Existing rows are unaffected; the identifier CHECK is widened, never narrowed.
*/

CREATE TABLE IF NOT EXISTS public.av_designer_diagrams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.pixel_map_projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  diagram_name text NOT NULL DEFAULT 'Untitled A/V Design',
  diagram_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (project_id)
);

ALTER TABLE public.av_designer_diagrams ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.av_designer_diagrams TO authenticated;

DROP POLICY IF EXISTS "select_av_designer_diagrams" ON public.av_designer_diagrams;
CREATE POLICY "select_av_designer_diagrams"
  ON public.av_designer_diagrams FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.project_collaborators c
      WHERE c.project_id = av_designer_diagrams.project_id
      AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_av_designer_diagrams" ON public.av_designer_diagrams;
CREATE POLICY "insert_av_designer_diagrams"
  ON public.av_designer_diagrams FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pixel_map_projects p
      WHERE p.id = av_designer_diagrams.project_id
      AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_av_designer_diagrams" ON public.av_designer_diagrams;
CREATE POLICY "update_av_designer_diagrams"
  ON public.av_designer_diagrams FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.project_collaborators c
      WHERE c.project_id = av_designer_diagrams.project_id
      AND c.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.project_collaborators c
      WHERE c.project_id = av_designer_diagrams.project_id
      AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "delete_av_designer_diagrams" ON public.av_designer_diagrams;
CREATE POLICY "delete_av_designer_diagrams"
  ON public.av_designer_diagrams FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_av_designer_diagrams_project_id ON public.av_designer_diagrams(project_id);
CREATE INDEX IF NOT EXISTS idx_av_designer_diagrams_user_id ON public.av_designer_diagrams(user_id);

-- Widen the tab_key allowlist to include the new tab (no data changes).
ALTER TABLE public.project_tab_identifiers DROP CONSTRAINT IF EXISTS project_tab_identifiers_tab_key_check;
ALTER TABLE public.project_tab_identifiers ADD CONSTRAINT project_tab_identifiers_tab_key_check
  CHECK (tab_key IN ('power_data', 'rack_drawing', 'pre_visual', 'signal_flow', 'hardware_list', 'tech_doc', 'av_designer'));

-- Allow admins to toggle visibility of the new tab.
CREATE OR REPLACE FUNCTION public.set_tab_visibility(p_tab_key text, p_hidden boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.jwt() -> 'app_metadata' ->> 'is_admin', 'false') <> 'true' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF p_tab_key NOT IN (
    'projects', 'pixel-map', 'calculator', 'power-data', 'hardware-list',
    'rack-drawing', 'signal-flow', 'pre-visual', 'my-products', 'add-led', 'av-designer'
  ) THEN
    RAISE EXCEPTION 'Invalid tab';
  END IF;

  INSERT INTO app_tab_settings (tab_key, hidden, updated_at)
  VALUES (p_tab_key, p_hidden, now())
  ON CONFLICT (tab_key) DO UPDATE
  SET hidden = EXCLUDED.hidden, updated_at = now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_tab_visibility(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_tab_visibility(text, boolean) TO authenticated;