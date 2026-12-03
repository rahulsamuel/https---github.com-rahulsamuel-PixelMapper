/*
# Add managed rack equipment categories

1. New Tables
- `rack_equipment_categories`
- `id` (uuid, primary key)
- `name` (text, administrator-facing category name)
- `slug` (text, stable key used to map the six existing categories)
- `color` (text, category color used throughout the rack library)
- `is_active` (boolean, allows a category to be retired without removing history)
- `created_at` and `updated_at` (timestamptz)

2. Modified Tables
- `rack_equipment_library`
- Adds nullable `category_id` referencing the managed category table.
- Existing equipment is assigned to the matching category using its current `type` value.
- Existing `type` values remain in place for backward compatibility with saved rack drawings.

3. Seed Data
- Creates the existing Processor, Power, Network, Utility, Media, and Other categories.
- Existing category rows are not overwritten if this migration is re-run.

4. Security
- Everyone may read active and inactive category records needed by the admin and rack library screens.
- Only authenticated administrators may create, edit, or delete categories.
- Rack equipment remains readable and insertable for the existing custom-equipment flow.
- Only authenticated administrators may update or delete rack equipment records.
- Category colors and names are unique without regard to letter case.

5. Important Notes
- Category deletion is blocked by the foreign-key relationship while equipment still uses that category.
- Admins can move equipment by changing its category assignment.
- The legacy `type` column is intentionally retained so previously saved rack layouts continue to load safely.
*/

CREATE TABLE IF NOT EXISTS public.rack_equipment_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  color text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rack_equipment_categories ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS rack_equipment_categories_name_lower_key
  ON public.rack_equipment_categories (lower(name));

CREATE UNIQUE INDEX IF NOT EXISTS rack_equipment_categories_color_lower_key
  ON public.rack_equipment_categories (lower(color));

GRANT SELECT ON public.rack_equipment_categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.rack_equipment_categories TO authenticated;

DROP POLICY IF EXISTS "read_rack_equipment_categories" ON public.rack_equipment_categories;
CREATE POLICY "read_rack_equipment_categories" ON public.rack_equipment_categories FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "admin_insert_rack_equipment_categories" ON public.rack_equipment_categories;
CREATE POLICY "admin_insert_rack_equipment_categories" ON public.rack_equipment_categories FOR INSERT
  TO authenticated
  WITH CHECK (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text);

DROP POLICY IF EXISTS "admin_update_rack_equipment_categories" ON public.rack_equipment_categories;
CREATE POLICY "admin_update_rack_equipment_categories" ON public.rack_equipment_categories FOR UPDATE
  TO authenticated
  USING (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text)
  WITH CHECK (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text);

DROP POLICY IF EXISTS "admin_delete_rack_equipment_categories" ON public.rack_equipment_categories;
CREATE POLICY "admin_delete_rack_equipment_categories" ON public.rack_equipment_categories FOR DELETE
  TO authenticated
  USING (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text);

INSERT INTO public.rack_equipment_categories (name, slug, color) VALUES
  ('Processor', 'processor', '#3b82f6'),
  ('Power', 'power', '#f59e0b'),
  ('Network', 'network', '#10b981'),
  ('Utility', 'utility', '#64748b'),
  ('Media', 'media', '#8b5cf6'),
  ('Other', 'other', '#71717a')
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.rack_equipment_library
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.rack_equipment_categories(id) ON DELETE RESTRICT;

UPDATE public.rack_equipment_library AS equipment
SET category_id = categories.id,
    color = categories.color
FROM public.rack_equipment_categories AS categories
WHERE equipment.category_id IS NULL
  AND categories.slug = equipment.type;

UPDATE public.rack_equipment_library AS equipment
SET category_id = categories.id,
    color = categories.color
FROM public.rack_equipment_categories AS categories
WHERE equipment.category_id IS NULL
  AND categories.slug = 'other';

CREATE INDEX IF NOT EXISTS rack_equipment_library_category_id_idx
  ON public.rack_equipment_library (category_id);

GRANT SELECT, INSERT ON public.rack_equipment_library TO anon, authenticated;
GRANT UPDATE, DELETE ON public.rack_equipment_library TO authenticated;

DROP POLICY IF EXISTS "select_rack_equipment" ON public.rack_equipment_library;
CREATE POLICY "select_rack_equipment" ON public.rack_equipment_library FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "insert_rack_equipment" ON public.rack_equipment_library;
CREATE POLICY "insert_rack_equipment" ON public.rack_equipment_library FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_rack_equipment" ON public.rack_equipment_library;
CREATE POLICY "update_rack_equipment" ON public.rack_equipment_library FOR UPDATE
  TO authenticated
  USING (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text)
  WITH CHECK (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text);

DROP POLICY IF EXISTS "delete_rack_equipment" ON public.rack_equipment_library;
CREATE POLICY "delete_rack_equipment" ON public.rack_equipment_library FOR DELETE
  TO authenticated
  USING (((auth.jwt() -> 'app_metadata'::text) ->> 'is_admin'::text) = 'true'::text);