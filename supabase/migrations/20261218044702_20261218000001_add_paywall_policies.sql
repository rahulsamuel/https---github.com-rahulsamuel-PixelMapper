/*
# Add paywall restrictive policies based on active access

1. What this does
  - For every table in `public` EXCEPT users, receipts, user_activity_events, contact_messages and
    led_listing_fee_acknowledgements, adds four RESTRICTIVE policies (select/insert/update/delete)
    for the authenticated role requiring `private.is_verified_user() AND public.has_active_access()`.
  - The exceptions stay available to any verified user: the account screen must be able to read its
    own tier, receipts/payment history must remain visible, and activity tracking and support
    contact keep working for everyone.
  - A signed-in, email-verified user past the 7-day grace period without a paid subscription or
    admin-granted tier can no longer read or write gated app data (projects, tab saves, snapshots,
    processors, signal flow, etc.).

2. Notes
  - Restrictive policies AND with the existing permissive policies; nothing else is changed.
  - Re-runnable: policies are dropped by name first.
*/

DO $$
DECLARE
  t record;
  gated boolean;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    gated := t.tablename NOT IN (
      'users', 'receipts', 'user_activity_events', 'contact_messages', 'led_listing_fee_acknowledgements'
    );

    IF gated THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'require_active_select', t.tablename);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (private.is_verified_user() AND public.has_active_access())', 'require_active_select', t.tablename);

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'require_active_insert', t.tablename);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (private.is_verified_user() AND public.has_active_access())', 'require_active_insert', t.tablename);

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'require_active_update', t.tablename);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (private.is_verified_user() AND public.has_active_access()) WITH CHECK (private.is_verified_user() AND public.has_active_access())', 'require_active_update', t.tablename);

      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'require_active_delete', t.tablename);
      EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (private.is_verified_user() AND public.has_active_access())', 'require_active_delete', t.tablename);
    END IF;
  END LOOP;
END $$;
