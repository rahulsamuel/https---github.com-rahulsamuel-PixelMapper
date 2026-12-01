"use client";

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { trackActivity } from '@/lib/user-activity';

function getPageName(pathname: string): string {
  const labels: Record<string, string> = {
    '/': 'Home',
    '/app': 'Pixel Map',
    '/projects': 'Projects',
    '/calculator': 'LED Calculator',
    '/power-data': 'Power & Data',
    '/hardware-list': 'Hardware List',
    '/rack-drawing': 'Rack Drawing',
    '/signal-flow': 'Signal Flow',
    '/pre-visual': 'Pre-Visual',
    '/my-products': 'My Products',
    '/receipts': 'Receipts',
  };
  if (labels[pathname]) return labels[pathname];
  if (pathname.startsWith('/admin/')) return `Admin · ${pathname.slice('/admin/'.length)}`;
  return pathname || 'Page';
}

export function ActivityTracker() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (loading || !user || !pathname || lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;
    void trackActivity('page_view', {
      name: `Visited ${getPageName(pathname)}`,
      pagePath: pathname,
    });
  }, [loading, pathname, user]);

  return null;
}
