'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase/client';
import {
  TIERS,
  cancelSubscription,
  formatTierPrice,
  getAccessState,
  startSubscriptionCheckout,
  tierName,
} from '@/lib/subscription';
import { Button } from '@/components/ui/button';

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function SubscriptionManager() {
  const { user, isAdmin, subscription } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.auth.getSession().then(({ data }) => setAccessToken(data.session?.access_token ?? null));
  }, [user]);

  if (!user) return null;

  const info = subscription ?? {
    tier: 'none' as const,
    tierSource: 'none' as const,
    subscriptionStatus: null,
    currentPeriodEnd: null,
    createdAt: null,
  };
  const access = getAccessState(info, isAdmin);
  const periodEnd = formatDate(info.currentPeriodEnd);

  const refresh = async () => {
    window.location.reload();
  };

  const cancel = async () => {
    if (!accessToken) {
      setError('Your session expired. Please sign in again.');
      return;
    }
    setBusy('cancel');
    setError(null);
    try {
      await cancelSubscription(accessToken);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const choose = async (tier: 'basic' | 'pro') => {
    if (!accessToken) {
      setError('Your session expired. Please sign in again.');
      return;
    }
    setBusy(tier);
    setError(null);
    try {
      const url = await startSubscriptionCheckout(tier, accessToken);
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start checkout. Please try again.');
      setBusy(null);
    }
  };

  let statusLine: string;
  let showCancel = false;
  switch (access.state) {
    case 'admin':
      statusLine = 'You have full access as the site administrator.';
      break;
    case 'admin-granted':
      statusLine = `You have the ${tierName(access.tier)} plan, granted by the site owner.`;
      break;
    case 'subscribed':
      statusLine = `You are on the ${tierName(access.tier)} plan.${periodEnd ? ` Current billing period ends ${periodEnd}.` : ''}`;
      showCancel = info.tierSource === 'stripe';
      break;
    case 'grace': {
      const endsAt = access.endsAt ? new Date(access.endsAt) : null;
      statusLine = endsAt
        ? `Free trial — full access until ${endsAt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}.`
        : 'Free trial — full access for a limited time.';
      break;
    }
    default:
      statusLine = 'No active plan.';
  }

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Subscription</h2>
      <p className="mt-2 text-sm text-muted-foreground">{statusLine}</p>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      {showCancel && (
        <Button
          variant="outline"
          className="mt-4"
          disabled={busy !== null}
          onClick={cancel}
        >
          {busy === 'cancel' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Cancel subscription
        </Button>
      )}

      {(access.state === 'expired' || access.state === 'grace') && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {TIERS.map(tier => (
            <div key={tier.id} className="rounded-lg border p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">{tier.name}</span>
                <span className="text-sm text-muted-foreground">
                  {formatTierPrice(tier.priceCents)}/month
                </span>
              </div>
              <Button
                className="mt-3 w-full"
                size="sm"
                disabled={busy !== null}
                onClick={() => choose(tier.id)}
              >
                {busy === tier.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Choose {tier.name}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
