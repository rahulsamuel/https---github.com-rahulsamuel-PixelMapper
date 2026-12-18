'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useHiddenTabsStore, type TabKey } from '@/lib/tab-visibility';
import { Button } from '@/components/ui/button';

export function TabGuard({ tab, children }: { tab: TabKey; children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const hiddenTabs = useHiddenTabsStore((s) => s.hiddenTabs);
  const router = useRouter();
  const hiddenForUser = hiddenTabs.has(tab) && !isAdmin;

  useEffect(() => {
    if (hiddenForUser) router.replace('/projects');
  }, [hiddenForUser, router]);

  if (hiddenForUser) {
    return (
      <div className="flex min-h-[50svh] flex-col items-center justify-center gap-3 px-4 text-center">
        <EyeOff className="h-8 w-8 text-muted-foreground" />
        <p className="text-muted-foreground">This section is currently unavailable.</p>
        <Button variant="outline" onClick={() => router.replace('/projects')}>
          Go to Projects
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
