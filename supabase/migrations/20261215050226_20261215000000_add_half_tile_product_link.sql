/*
# Add half-tile product link to LED products

1. Modified Tables
- `led_products`: adds a nullable `half_tile_product_id` column (uuid, references `led_products.id`, ON DELETE SET NULL).
  - Purpose: lets an admin explicitly declare which LED product is the half-tile variant of a given full-tile product (e.g. ABSEN SA2.6 500x500mm is the half tile of ABSEN SA2.6 1000x500mm). The LED Calculator uses this real link instead of guessing by dimensions.
  - The link is stored on the HALF-tile product row, pointing at its full-tile parent. NULL means the product is not a half-tile variant.
  - ON DELETE SET NULL keeps data safe: deleting the full product only clears the link, never deletes the half product.

2. Security
- No RLS changes: existing row level security policies on `led_products` continue to govern access to the new column.
- No new grants needed: existing table-level grants cover the added column.
*/

ALTER TABLE led_products
  ADD COLUMN IF NOT EXISTS half_tile_product_id uuid REFERENCES led_products(id) ON DELETE SET NULL;
