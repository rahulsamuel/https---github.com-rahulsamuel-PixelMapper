'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { TAB_KEYS, TAB_LABELS, type TabKey } from '@/lib/tab-visibility';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

export function TabVisibilityPanel() {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('app_tab_settings')
          .select('tab_key, hidden');
        if (fetchError) throw fetchError;
        const map: Record<string, boolean> = {};
        for (const row of data ?? []) {
          if (TAB_KEYS.includes(row.tab_key)) map[row.tab_key] = !!row.hidden;
        }
        setHidden(map);
      } catch {
        setError('Could not load tab settings.');
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const toggle = async (tab: TabKey, nextHidden: boolean) => {
    setBusy(tab);
    setError(null);
    try {
      const { error: rpcError } = await supabase.rpc('set_tab_visibility', {
        p_tab_key: tab,
        p_hidden: nextHidden,
      });
      if (rpcError) throw rpcError;
      setHidden((prev) => ({ ...prev, [tab]: nextHidden }));
    } catch {
      setError('Could not save the change. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-card/60 p-4 text-sm text-muted-foreground">
        Hidden tabs disappear from the header and sidebar and cannot be opened by regular users.
        Admins always see every tab. Hiding a tab does not delete anything — turn it back on at any time.
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Tab</th>
              <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
              <th className="text-right px-4 py-3 font-medium text-muted-foreground">Hidden from users</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {TAB_KEYS.map((tab) => (
              <tr key={tab} className="hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3 font-medium">{TAB_LABELS[tab]}</td>
                <td className="px-4 py-3">
                  {busy === tab ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : hidden[tab] ? (
                    <Badge variant="secondary" className="gap-1"><EyeOff className="h-3 w-3" />Hidden</Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1"><Eye className="h-3 w-3" />Visible</Badge>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <Switch
                      checked={!!hidden[tab]}
                      onCheckedChange={(v) => toggle(tab, v)}
                      disabled={busy === tab || !loaded}
                    />
                  </div>
                </td>
              </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Lock className="h-3 w-3" />
        Changes take effect the next time users load the app.
      </p>
    </div>
  );
}
