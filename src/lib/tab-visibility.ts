'use client';

import { create } from 'zustand';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/auth-context';

export type TabKey =
  | 'projects'
  | 'pixel-map'
  | 'calculator'
  | 'power-data'
  | 'hardware-list'
  | 'rack-drawing'
  | 'signal-flow'
  | 'av-designer'
  | 'pre-visual'
  | 'my-products'
  | 'add-led';

export const TAB_KEYS: TabKey[] = [
  'projects',
  'pixel-map',
  'calculator',
  'power-data',
  'hardware-list',
  'rack-drawing',
  'signal-flow',
  'av-designer',
  'pre-visual',
  'my-products',
  'add-led',
];

export const TAB_LABELS: Record<TabKey, string> = {
  'projects': 'Projects',
  'pixel-map': 'Pixel Map',
  'calculator': 'LED Calculator',
  'power-data': 'Power & Data',
  'hardware-list': 'Hardware List',
  'rack-drawing': 'Rack Drawing',
  'signal-flow': 'Signal Flow',
  'av-designer': 'A/V Designer',
  'pre-visual': 'Pre-Visual',
  'my-products': 'My Products',
  'add-led': 'Add LED Product',
};

interface HiddenTabsState {
  hiddenTabs: Set<TabKey>;
  loaded: boolean;
  setHiddenTabs: (tabs: TabKey[]) => void;
}

export const useHiddenTabsStore = create<HiddenTabsState>((set) => ({
  hiddenTabs: new Set<TabKey>(),
  loaded: false,
  setHiddenTabs: (tabs) => set({ hiddenTabs: new Set(tabs), loaded: true }),
}));

export function isTabHidden(hiddenTabs: Set<TabKey>, tab: TabKey): boolean {
  return hiddenTabs.has(tab);
}

export function useHiddenTabs(): Set<TabKey> {
  const hiddenTabs = useHiddenTabsStore((s) => s.hiddenTabs);
  return hiddenTabs;
}

export function useTabVisibilityLoader() {
  const { user } = useAuth();
  const setHiddenTabs = useHiddenTabsStore((s) => s.setHiddenTabs);

  useEffect(() => {
    if (!user) {
      setHiddenTabs([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('app_tab_settings')
          .select('tab_key, hidden')
          .eq('hidden', true);
        if (error) throw error;
        if (cancelled) return;
        setHiddenTabs((data ?? []).map((r) => r.tab_key as TabKey).filter((k) => TAB_KEYS.includes(k)));
      } catch {
        if (!cancelled) setHiddenTabs([]);
      }
    })();
    return () => { cancelled = true; };
  }, [user, setHiddenTabs]);
}
