/*
# Add payment status tracking to LED products

1. Modified Table
- `public.led_products.receipt_id` (uuid, nullable): links a product to the
  receipt that paid for its listing fee.
- `public.led_products.payment_status` (text, required): stores `paid`,
  `pending`, or `failed` for the product's listing payment. Existing products
  default to `paid` because they were created before payment tracking existed.

2. Data Backfill
- Existing products referenced by paid receipt items are linked to those
  receipts and marked `paid`.
- No product or receipt rows are deleted.

3. Security
- Browser users may continue to edit product specifications and visibility,
  but cannot insert or update `receipt_id` or `payment_status`.
- Payment fields remain writable by the server-side payment functions through
  the existing service role privileges.
- The existing row-level policies continue to control which product rows each
  signed-in user or administrator can access.

4. Important Notes
- A database check constraint limits payment status to the three supported
  values.
- The receipt link is nullable for legacy and administrator-created products.
- The index supports admin and user payment-status lookups.
*/

ALTER TABLE public.led_products
  ADD COLUMN IF NOT EXISTS receipt_id uuid REFERENCES public.receipts(id) ON DELETE SET NULL;

ALTER TABLE public.led_products
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'paid';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.led_products'::regclass
      AND conname = 'led_products_payment_status_check'
  ) THEN
    ALTER TABLE public.led_products
      ADD CONSTRAINT led_products_payment_status_check
      CHECK (payment_status IN ('paid', 'pending', 'failed'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS led_products_payment_status_idx
  ON public.led_products (payment_status);

UPDATE public.led_products AS product
SET receipt_id = receipt.id,
    payment_status = 'paid'
FROM public.receipts AS receipt,
     LATERAL jsonb_array_elements(receipt.items) AS item
WHERE receipt.status = 'paid'
  AND item->>'led_product_id' = product.id::text
  AND product.receipt_id IS NULL;

REVOKE INSERT, UPDATE ON public.led_products FROM authenticated;

GRANT INSERT (
  manufacturer,
  product_name,
  tile_width_px,
  tile_height_px,
  watts_per_tile,
  avg_watts_per_tile,
  pixel_pitch_mm,
  tile_width_mm,
  tile_height_mm,
  tile_depth_mm,
  tile_weight_kg,
  max_power_w_per_sqm,
  avg_power_w_per_sqm,
  max_brightness_nit,
  refresh_rate_hz,
  grayscale_bit,
  contrast_ratio,
  color_temperature_k,
  viewing_angle_h,
  viewing_angle_v,
  drive_mode,
  led_type,
  ip_rating,
  certification,
  application_indoor,
  application_outdoor,
  application_floor,
  product_image_url,
  spec_sheet_url,
  created_by,
  visibility
) ON public.led_products TO authenticated;

GRANT UPDATE (
  manufacturer,
  product_name,
  tile_width_px,
  tile_height_px,
  watts_per_tile,
  avg_watts_per_tile,
  pixel_pitch_mm,
  tile_width_mm,
  tile_height_mm,
  tile_depth_mm,
  tile_weight_kg,
  max_power_w_per_sqm,
  avg_power_w_per_sqm,
  max_brightness_nit,
  refresh_rate_hz,
  grayscale_bit,
  contrast_ratio,
  color_temperature_k,
  viewing_angle_h,
  viewing_angle_v,
  drive_mode,
  led_type,
  ip_rating,
  certification,
  application_indoor,
  application_outdoor,
  application_floor,
  product_image_url,
  spec_sheet_url,
  visibility,
  updated_at
) ON public.led_products TO authenticated;
