'use client';

import { useState } from 'react';
import { CreditCard, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase/client';
import { openBillingPortal } from '@/lib/subscription';
import { Button } from '@/components/ui/button';

export function PaymentMethods() {
  const { user, isAdmin, subscription } = useAuth();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const hasBillingAccount = isAdmin || (subscription?.tierSource === 'stripe');

  const open = async () => {
    setOpening(true);
    setError(null);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setError('Your session expired. Please sign in again.');
        return;
      }
      const url = await openBillingPortal(token);
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open payment settings. Please try again.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Payment method</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Update your saved card, billing details, and download invoices through Stripe&apos;s secure billing portal.
      </p>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      {hasBillingAccount ? (
        <Button className="mt-4 gap-2" onClick={open} disabled={opening}>
          {opening ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
          Manage payment method
        </Button>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          After you subscribe with a card, you can update it here at any time.
        </p>
      )}
    </div>
  );
}
