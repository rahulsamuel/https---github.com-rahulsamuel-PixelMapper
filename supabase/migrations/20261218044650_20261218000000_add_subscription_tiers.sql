/*
# Add subscription tier columns and access functions

1. New columns on `public.users`
  - `subscription_tier` text NOT NULL DEFAULT 'none' — 'none', 'basic' ($5.99/mo) or 'pro' ($9.99/mo).
  - `tier_source` text NOT NULL DEFAULT 'none' — 'stripe' (paid subscription), 'admin' (granted by
    an admin, e.g. friends & family bypass) or 'none'.
  - `tier_updated_at` timestamptz — last time the tier changed.
  - `stripe_customer_id`, `stripe_subscription_id` text — Stripe identifiers for the account.
  - `subscription_status` text — raw Stripe subscription status ('active', 'trialing', 'canceled', ...).
  - `current_period_end` timestamptz — end of the current billing period; access is kept until a
    cancelled period finishes.

2. `public.has_active_access()` — SECURITY DEFINER, STABLE. True when the caller is an admin
   (auth app_metadata), OR has an admin-granted tier, OR has an active/trialing Stripe subscription,
   OR is within the 7-day grace period from profile creation. EXECUTE: authenticated only.

3. `public.set_user_tier(p_user_id uuid, p_tier text)` — SECURITY DEFINER admin RPC. Caller must be
   admin per auth app_metadata. p_tier in ('none','basic','pro'); sets tier_source='admin' unless
   'none'. Overrides any Stripe subscription. Returns a status string only.

4. Grants — SELECT on the new columns to authenticated (app reads own tier); SELECT+UPDATE on the
   subscription columns to service_role (Stripe webhook writes them). No direct write grant to
   authenticated: tier changes go through the admin RPC only.
*/

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS subscription_tier text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS tier_source text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS tier_updated_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS subscription_status text,
  ADD COLUMN IF NOT EXISTS current_period_end timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_subscription_tier_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_subscription_tier_check
      CHECK (subscription_tier IN ('none', 'basic', 'pro'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_tier_source_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_tier_source_check
      CHECK (tier_source IN ('none', 'stripe', 'admin'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.has_active_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $fnaa$
  SELECT COALESCE((
    SELECT (raw_app_meta_data ->> 'is_admin')::boolean
    FROM auth.users
    WHERE id = auth.uid()
  ), false)
  OR EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = auth.uid()
      AND (
        (u.tier_source = 'admin' AND u.subscription_tier IN ('basic', 'pro'))
        OR (u.tier_source = 'stripe' AND u.subscription_status IN ('active', 'trialing'))
        OR u.created_at > now() - interval '7 days'
      )
  );
$fnaa$;

REVOKE EXECUTE ON FUNCTION public.has_active_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_access() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_user_tier(p_user_id uuid, p_tier text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fnsut$
DECLARE
  v_is_admin boolean;
BEGIN
  SELECT COALESCE((raw_app_meta_data ->> 'is_admin')::boolean, false)
    INTO v_is_admin
    FROM auth.users
    WHERE id = auth.uid();

  IF v_is_admin IS NOT TRUE THEN
    RETURN 'unauthorized';
  END IF;

  IF p_tier NOT IN ('none', 'basic', 'pro') THEN
    RETURN 'invalid_tier';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
    RETURN 'not_found';
  END IF;

  UPDATE public.users
  SET subscription_tier = p_tier,
      tier_source = CASE WHEN p_tier = 'none' THEN 'none' ELSE 'admin' END,
      tier_updated_at = now()
  WHERE id = p_user_id;

  RETURN 'ok';
END;
$fnsut$;

REVOKE EXECUTE ON FUNCTION public.set_user_tier(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_tier(uuid, text) TO authenticated;

GRANT SELECT (
  subscription_tier, tier_source, tier_updated_at,
  stripe_customer_id, stripe_subscription_id,
  subscription_status, current_period_end
) ON public.users TO authenticated;

GRANT SELECT (
  subscription_tier, tier_source, tier_updated_at,
  stripe_customer_id, stripe_subscription_id,
  subscription_status, current_period_end
), UPDATE (
  subscription_tier, tier_source, tier_updated_at,
  stripe_customer_id, stripe_subscription_id,
  subscription_status, current_period_end
) ON public.users TO service_role;
