'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { RequireAuth } from '@/components/auth/require-auth';
import { ProfileCard } from '@/components/settings/profile-card';
import { SubscriptionManager } from '@/components/settings/subscription-manager';
import { BillingHistory } from '@/components/settings/billing-history';
import { PaymentMethods } from '@/components/settings/payment-methods';

function SubscriptionSuccessBanner() {
  const params = useSearchParams();
  const status = params.get('subscription');
  if (status !== 'success' && status !== 'cancelled') return null;
  return (
    <div className="mx-auto max-w-4xl px-4 pt-6">
      <div
        className={
          'rounded-lg border p-4 text-sm ' +
          (status === 'success'
            ? 'border-green-200 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-100'
            : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100')
        }
      >
        {status === 'success'
          ? 'Subscription started — thank you! It can take a few seconds for your plan to appear.'
          : 'Checkout was cancelled. Your plan has not changed.'}
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RequireAuth>
      <Suspense fallback={null}>
        <SubscriptionSuccessBanner />
      </Suspense>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <h1 className="text-2xl font-bold tracking-tight">Account</h1>
        <p className="mt-1 text-muted-foreground">Manage your subscription.</p>
        <div className="mt-8 space-y-6">
          <ProfileCard />
          <SubscriptionManager />
          <PaymentMethods />
          <BillingHistory />
        </div>
      </div>
    </RequireAuth>
  );
}
