'use client';

import { useEffect, useState } from 'react';
import { Download, ExternalLink, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase/client';
import {
  fetchSubscriptionInvoices,
  formatTierPrice,
  type InvoiceLine,
} from '@/lib/subscription';
import { formatCents } from '@/lib/format-cents';
import { PaymentStatusPill } from '@/components/receipts/receipts-view';

export function BillingHistory() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<InvoiceLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      try {
        const lines = await fetchSubscriptionInvoices(token);
        if (!cancelled) setInvoices(lines);
      } catch (err) {
        if (!cancelled) {
          setInvoices([]);
          setError(err instanceof Error ? err.message : 'Could not load billing history.');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  if (!user) return null;

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Billing history</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Invoices and receipts for your subscription payments.
      </p>

      {invoices === null && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      )}

      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

      {invoices !== null && !error && invoices.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          No invoices yet. They appear here after your first subscription payment.
        </p>
      )}

      {invoices !== null && invoices.length > 0 && (
        <div className="mt-4 divide-y rounded-lg border">
          {invoices.map(inv => (
            <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{inv.number ?? 'Invoice'}</p>
                  <PaymentStatusPill status={inv.status === 'paid' ? 'paid' : inv.status} />
                </div>
                <p className="text-xs text-muted-foreground truncate max-w-md">{inv.description}</p>
                {inv.paidAt && (
                  <p className="text-xs text-muted-foreground">
                    {new Date(inv.paidAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tabular-nums">
                  {formatCents(inv.amountCents)}
                  <span className="ml-1 text-xs font-normal uppercase text-muted-foreground">{inv.currency}</span>
                </span>
                {inv.pdfUrl && (
                  <a href={inv.pdfUrl} target="_blank" rel="noreferrer">
                    <button
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm hover:bg-muted"
                      aria-label={`Download invoice ${inv.number ?? ''}`}
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                  </a>
                )}
                {inv.hostedInvoiceUrl && (
                  <a href={inv.hostedInvoiceUrl} target="_blank" rel="noreferrer">
                    <button
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm hover:bg-muted"
                      aria-label={`Open invoice ${inv.number ?? ''} in Stripe`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> View
                    </button>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
