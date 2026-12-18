'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase/client';
import {
  TIERS,
  formatTierPrice,
  getAccessState,
  startSubscriptionCheckout,
} from '@/lib/subscription';
import { Button } from '@/components/ui/button';

export function SubscribeGate({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, subscription, loading } = useAuth();
  const [starting, setStarting] = useState<'basic' | 'pro' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.auth.getSession().then(({ data }) => {
      setAccessToken(data.session?.access_token ?? null);
    });
  }, [user]);

  if (loading) {
    return (
      <div className="flex min-h-[50svh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!user) return null;

  const access = getAccessState(
    subscription ?? {
      tier: 'none',
      tierSource: 'none',
      subscriptionStatus: null,
      currentPeriodEnd: null,
      createdAt: null,
    },
    isAdmin,
  );

  if (access.state !== 'expired') return <>{children}</>;

  const choose = async (tier: 'basic' | 'pro') => {
    if (!accessToken) {
      setError('Your session expired. Please sign in again.');
      return;
    }
    setStarting(tier);
    setError(null);
    try {
      const url = await startSubscriptionCheckout(tier, accessToken);
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setStarting(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">Choose your plan</h1>
        <p className="mt-2 text-muted-foreground">
          Your free trial has ended. Pick a plan to keep using MapMyLED.
        </p>
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
      </div>
      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {TIERS.map(tier => (
          <div key={tier.id} className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold">{tier.name}</h2>
            <p className="mt-1 text-3xl font-bold">
              {formatTierPrice(tier.priceCents)}
              <span className="text-sm font-normal text-muted-foreground">/month</span>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{tier.blurb}</p>
            <ul className="mt-5 space-y-2">
              {tier.features.map(f => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {f}
                </li>
              ))}
            </ul>
            <Button className="mt-6 w-full" disabled={starting !== null} onClick={() => choose(tier.id)}>
              {starting === tier.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Subscribe to {tier.name}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
