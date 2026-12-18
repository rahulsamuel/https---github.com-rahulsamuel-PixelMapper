/*
# Add user avatars

1. Schema changes
  - Adds a nullable `avatar_url` text column to `public.users` holding the public URL of the
    user's profile photo (stored in the `avatars` storage bucket).
2. Storage changes
  - Creates a new public storage bucket `avatars` (idempotent; keeps existing state on conflict).
3. Security changes
  - Extends the existing column-level UPDATE grant on `public.users` for `authenticated` to
    include `avatar_url`, so users can set/clear their own photo but nothing else.
  - Adds storage policies on the `avatars` bucket:
      - Anyone (anon + authenticated) can READ avatar files (photos are shown next to names).
      - Authenticated users can INSERT, UPDATE, and DELETE only inside their own folder
        `avatars/<their-user-id>/...`, enforced via `storage.foldername(name)[1] = auth.uid()`.
4. Important notes
  1. Existing rows are unaffected (`avatar_url` is NULL until a user uploads a photo).
  2. The bucket is public-read on purpose: avatars are displayed in the account profile and
     collaboration surfaces. Write access stays strictly owner-scoped.
*/

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url text;

GRANT UPDATE (avatar_url) ON public.users TO authenticated;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_insert_own_folder" ON storage.objects;
CREATE POLICY "avatars_insert_own_folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "avatars_update_own_folder" ON storage.objects;
CREATE POLICY "avatars_update_own_folder"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "avatars_delete_own_folder" ON storage.objects;
CREATE POLICY "avatars_delete_own_folder"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
