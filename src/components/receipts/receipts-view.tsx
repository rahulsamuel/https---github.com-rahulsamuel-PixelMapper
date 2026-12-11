'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Eye, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/auth-context';
import { fetchReceipts, formatReceiptDate, type Receipt } from '@/lib/receipts';
import { downloadReceiptPdf } from '@/lib/receipt-pdf';
import { formatCents } from '@/lib/product-checkout';
import { ReceiptDetailDialog } from '@/components/receipts/receipt-detail-dialog';
import { cn } from '@/lib/utils';

const STATUS_META: Record<string, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-emerald-100 text-emerald-800' },
  pending: { label: 'Pending', className: 'bg-amber-100 text-amber-800' },
  expired: { label: 'Expired', className: 'bg-red-100 text-red-700' },
  failed: { label: 'Failed', className: 'bg-red-100 text-red-700' },
};

export function PaymentStatusPill({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? { label: status, className: 'bg-muted text-muted-foreground' };
  return (
    <span className={cn('text-xs font-medium rounded-full px-2.5 py-0.5 capitalize', meta.className)}>
      {meta.label}
    </span>
  );
}

export function ReceiptsView() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewReceipt, setViewReceipt] = useState<Receipt | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    fetchReceipts().then(({ data, error }) => {
      setReceipts(data);
      setLoadError(error);
      setLoading(false);
    });
  }, [userId]);

  const summary = useMemo(() => {
    let totalPaidCents = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let expiredCount = 0;
    for (const receipt of receipts) {
      if (receipt.status === 'paid') {
        paidCount += 1;
        totalPaidCents += receipt.total_cents;
      } else if (receipt.status === 'pending') {
        pendingCount += 1;
      } else {
        expiredCount += 1;
      }
    }
    return { totalPaidCents, paidCount, pendingCount, expiredCount };
  }, [receipts]);

  async function handleDownload(receipt: Receipt) {
    setDownloadingId(receipt.id);
    setDownloadError(null);
    try {
      await downloadReceiptPdf(receipt);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not download the receipt.');
    } finally {
      setDownloadingId(null);
    }
  }

  if (authLoading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  if (!user) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center space-y-4">
        <p className="text-muted-foreground">Sign in to see your payment history.</p>
        <Link href="/login">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Payment History</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Every transaction for your product listing fees, with receipts and downloadable PDF invoices.
        </p>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Loading payments...</p>}
      {loadError && <p className="text-sm text-destructive">Could not load your payments: {loadError}</p>}
      {downloadError && <p className="text-sm text-destructive">{downloadError}</p>}

      {!loading && !loadError && receipts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total paid</p>
            <p className="text-2xl font-bold tabular-nums mt-1">{formatCents(summary.totalPaidCents)}</p>
            <p className="text-xs text-muted-foreground mt-1">{summary.paidCount} completed {summary.paidCount === 1 ? 'payment' : 'payments'}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Pending</p>
            <p className="text-2xl font-bold tabular-nums mt-1">{summary.pendingCount}</p>
            <p className="text-xs text-muted-foreground mt-1">{summary.pendingCount === 0 ? 'Nothing awaiting payment' : 'Awaiting payment confirmation'}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Expired</p>
            <p className="text-2xl font-bold tabular-nums mt-1">{summary.expiredCount}</p>
            <p className="text-xs text-muted-foreground mt-1">{summary.expiredCount === 0 ? 'No expired checkouts' : 'Start a new checkout to retry'}</p>
          </div>
        </div>
      )}

      {!loading && !loadError && receipts.length === 0 && (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          You have no payments yet.
        </div>
      )}

      {receipts.length > 0 && (
        <div className="rounded-xl border bg-card divide-y">
          {receipts.map(receipt => {
            const isPaid = receipt.status === 'paid';
            const productNames = receipt.items.map(item => `${item.manufacturer} ${item.product_name}`).join(', ');
            return (
              <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{receipt.receipt_number}</p>
                    <PaymentStatusPill status={receipt.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatReceiptDate(receipt.paid_at ?? receipt.created_at)} · {receipt.items.length} {receipt.items.length === 1 ? 'product' : 'products'}
                  </p>
                  <p className="text-xs text-muted-foreground truncate max-w-md" title={productNames}>
                    {productNames}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums">{formatCents(receipt.total_cents)}</span>
                  <Button variant="outline" size="sm" onClick={() => setViewReceipt(receipt)}>
                    <Eye className="w-3.5 h-3.5 mr-1.5" /> View
                  </Button>
                  {isPaid && (
                    <Button variant="outline" size="sm" onClick={() => handleDownload(receipt)} disabled={downloadingId === receipt.id}>
                      {downloadingId === receipt.id
                        ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        : <Download className="w-3.5 h-3.5 mr-1.5" />}
                      Invoice
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReceiptDetailDialog
        receipt={viewReceipt}
        onOpenChange={open => { if (!open) setViewReceipt(null); }}
        onDownload={handleDownload}
        downloading={viewReceipt !== null && downloadingId === viewReceipt.id}
      />
    </div>
  );
}
