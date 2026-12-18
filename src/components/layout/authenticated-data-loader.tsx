'use client';

import { useAuth } from '@/contexts/auth-context';
import { useTabVisibilityLoader } from '@/lib/tab-visibility';

export function AuthenticatedDataLoader() {
  useTabVisibilityLoader();
  return null;
}
