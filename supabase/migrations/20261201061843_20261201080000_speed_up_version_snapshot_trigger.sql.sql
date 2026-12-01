/*
# Speed up version-snapshot trigger on pixel_map_projects

1. Problem
- Every autosave of a project re-runs a trigger that checks the version history
  table by scanning rows without a matching index. With 229 MB of version
  history across 320 rows (each up to ~2.3 MB), that scan is slow, and with the
  app autosaving every few seconds it kept the database busy enough that other
  queries (including loading a project) started timing out (error 57014).

2. Changes
- No tables or columns are added or removed. No data is changed or deleted.
- Add an index on `pixel_map_project_versions (project_id, created_at DESC)`
  so the trigger's "was there a version in the last 5 minutes?" check and the
  "keep newest 50" cleanup become instant index lookups instead of full scans.

3. Security
- None. RLS, policies, and grants are untouched.

4. Notes
- Idempotent: uses CREATE INDEX IF NOT EXISTS (using CONCURRENTLY is not
  possible inside a transaction, so a plain create is used; the table is small
  in row count, so this is quick).
*/

CREATE INDEX IF NOT EXISTS idx_pixel_map_project_versions_project_created
ON public.pixel_map_project_versions (project_id, created_at DESC);
