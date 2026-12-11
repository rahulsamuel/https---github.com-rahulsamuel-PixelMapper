/*
# Keep public user profiles synchronized with auth accounts

1. New Function
- `public.handle_new_auth_user`: creates the matching public profile whenever a new
  authentication account is created. It copies the account email and optional
  full name/company metadata.

2. Modified Data
- Existing authentication accounts without a public profile are backfilled into
  `public.users` without deleting or changing existing profile records.

3. Security
- The synchronization function runs as a security definer with a fixed search path
  so account creation does not depend on the signed-in user's table privileges.
- Direct execution of the synchronization function is revoked from public client
  roles; it is intended to run only through the auth trigger.

4. Important Notes
- Existing profiles are preserved through `ON CONFLICT DO NOTHING`.
- Accounts without an email are skipped because `public.users.email` is required.
- This prevents paid product processing from failing because a newly verified user
  has no corresponding public profile row.
*/

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.users (id, email, full_name, company)
  VALUES (
    NEW.id,
    lower(btrim(NEW.email)),
    nullif(btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(btrim(COALESCE(NEW.raw_user_meta_data ->> 'company', '')), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

INSERT INTO public.users (id, email, full_name, company)
SELECT
  au.id,
  lower(btrim(au.email)),
  nullif(btrim(COALESCE(au.raw_user_meta_data ->> 'full_name', '')), ''),
  nullif(btrim(COALESCE(au.raw_user_meta_data ->> 'company', '')), '')
FROM auth.users AS au
WHERE au.email IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.users AS pu
    WHERE pu.id = au.id
  )
ON CONFLICT (id) DO NOTHING;
