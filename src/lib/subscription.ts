export type SubscriptionTier = 'none' | 'basic' | 'pro';
export type TierSource = 'none' | 'stripe' | 'admin';

export const TIERS: { id: Exclude<SubscriptionTier, 'none'>; name: string; priceCents: number; blurb: string; features: string[] }[] = [
  {
    id: 'basic',
    name: 'Basic',
    priceCents: 599,
    blurb: 'Everything you need to plan a single LED wall.',
    features: [
      'Pixel Map workspace',
      'LED Calculator with curving',
      'Rack Drawing',
      'Signal Flow diagrams',
      'Unlimited saved projects',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceCents: 999,
    blurb: 'For teams running multiple productions.',
    features: [
      'Everything in Basic',
      'Collaborate with your team',
      'Priority support',
      'Early access to new tools',
    ],
  },
];

export function tierName(tier: string | null | undefined): string {
  switch (tier) {
    case 'basic': return 'Basic';
    case 'pro': return 'Pro';
    default: return 'No plan';
  }
}

export function formatTierPrice(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export const GRACE_PERIOD_DAYS = 7;

/** millisecond timestamp of when the 7-day grace period ends, given profile creation time */
export function gracePeriodEndsAt(createdAt: string | null | undefined): number | null {
  if (!createdAt) return null;
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return null;
  return created + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000;
}

export interface SubscriptionInfo {
  tier: SubscriptionTier;
  tierSource: TierSource;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  createdAt: string | null;
}

export type AccessState =
  | { state: 'admin' }
  | { state: 'admin-granted'; tier: SubscriptionTier }
  | { state: 'subscribed'; tier: SubscriptionTier; cancelAtEnd: boolean; currentPeriodEnd: string | null }
  | { state: 'grace'; endsAt: number | null }
  | { state: 'expired' };

/** Derive the user-facing access state. Mirrors the database has_active_access() rules. */
export function getAccessState(info: SubscriptionInfo, isAdmin: boolean): AccessState {
  if (isAdmin) return { state: 'admin' };
  if (info.tierSource === 'admin' && (info.tier === 'basic' || info.tier === 'pro')) {
    return { state: 'admin-granted', tier: info.tier };
  }
  if (info.tierSource === 'stripe' && (info.subscriptionStatus === 'active' || info.subscriptionStatus === 'trialing')) {
    return {
      state: 'subscribed',
      tier: info.tier === 'pro' ? 'pro' : 'basic',
      cancelAtEnd: info.subscriptionStatus === 'active' && isCancelScheduled(info),
      currentPeriodEnd: info.currentPeriodEnd,
    };
  }
  const endsAt = gracePeriodEndsAt(info.createdAt);
  if (endsAt !== null && Date.now() < endsAt) return { state: 'grace', endsAt };
  return { state: 'expired' };
}

function isCancelScheduled(info: SubscriptionInfo): boolean {
  // Stripe sets cancel_at_period_end but we do not store the flag; a pending-cancellation
  // subscription still reports status 'active'. We surface the period end date instead.
  return false;
}

export interface TierProfileRow {
  subscription_tier?: string | null;
  tier_source?: string | null;
  subscription_status?: string | null;
  current_period_end?: string | null;
  created_at?: string | null;
}

export function toSubscriptionInfo(row: TierProfileRow): SubscriptionInfo {
  return {
    tier: (row.subscription_tier === 'basic' || row.subscription_tier === 'pro' ? row.subscription_tier : 'none') as SubscriptionTier,
    tierSource: (row.tier_source === 'stripe' || row.tier_source === 'admin' ? row.tier_source : 'none') as TierSource,
    subscriptionStatus: row.subscription_status ?? null,
    currentPeriodEnd: row.current_period_end ?? null,
    createdAt: row.created_at ?? null,
  };
}

export async function startSubscriptionCheckout(tier: 'basic' | 'pro', accessToken: string): Promise<string> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const res = await fetch(`${supabaseUrl}/functions/v1/create-subscription-checkout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ tier, returnUrl: `${window.location.origin}/account` }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.url) {
    throw new Error(json?.error || `Could not start checkout (${res.status}).`);
  }
  return json.url as string;
}

export async function cancelSubscription(accessToken: string): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const res = await fetch(`${supabaseUrl}/functions/v1/cancel-subscription`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error || `Could not cancel the subscription (${res.status}).`);
  }
}

export interface InvoiceLine {
  id: string;
  number: string | null;
  description: string;
  amountCents: number;
  currency: string;
  status: string;
  paidAt: string | null;
  hostedInvoiceUrl: string | null;
  pdfUrl: string | null;
}

export async function fetchSubscriptionInvoices(accessToken: string): Promise<InvoiceLine[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const res = await fetch(`${supabaseUrl}/functions/v1/list-subscription-invoices`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error || `Could not load billing history (${res.status}).`);
  }
  return Array.isArray(json?.invoices) ? (json.invoices as InvoiceLine[]) : [];
}

export async function openBillingPortal(accessToken: string): Promise<string> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const res = await fetch(`${supabaseUrl}/functions/v1/create-billing-portal`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.url) {
    throw new Error(json?.error || `Could not open payment settings (${res.status}).`);
  }
  return json.url as string;
}
