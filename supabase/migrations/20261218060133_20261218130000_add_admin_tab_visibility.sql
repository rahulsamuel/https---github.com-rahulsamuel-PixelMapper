/*
# Admin-controlled app tab visibility

1. New Tables
- `public.app_tab_settings`
  - `tab_key` (text, primary key) — identifier of an app tab (e.g. 'projects', 'pixel-map',
    'calculator', 'power-data', 'hardware-list', 'rack-drawing', 'signal-flow', 'pre-visual',
    'my-products', 'add-led').
  - `hidden` (boolean, default false) — when true, the tab is hidden from every signed-in user
    except admins.
  - `updated_at` (timestamptz) — last change time.
2. Security
  - RLS enabled on `app_tab_settings`.
  - SELECT granted to `authenticated` (all signed-in users need to know which tabs are hidden so
    the UI can hide them). No INSERT/UPDATE/DELETE grants: regular users can never change settings.
  - New SECURITY DEFINER function `set_tab_visibility(p_tab_key text, p_hidden boolean)`:
    verifies the caller is an admin via the JWT `app_metadata.is_admin` claim, validates the tab
    key against a fixed allowlist, then upserts the setting. EXECUTE revoked from PUBLIC and anon,
    granted to `authenticated`.
3. Important notes
  1. Table starts empty: every tab is visible by default (absent row = visible).
  2. Admins always see all tabs regardless of settings — enforced in the app UI.
*/

CREATE TABLE IF NOT EXISTS public.app_tab_settings (
  tab_key text PRIMARY KEY,
  hidden boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_tab_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.app_tab_settings TO authenticated;

DROP POLICY IF EXISTS "authenticated_can_read_tab_settings" ON public.app_tab_settings;
CREATE POLICY "authenticated_can_read_tab_settings"
ON public.app_tab_settings FOR SELECT
TO authenticated
USING (true);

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
    'rack-drawing', 'signal-flow', 'pre-visual', 'my-products', 'add-led'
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
