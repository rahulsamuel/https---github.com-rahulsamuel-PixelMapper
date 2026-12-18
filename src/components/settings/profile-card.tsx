'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase/client';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

function getInitials(name: string | null, email: string): string {
  const source = name?.trim() || email.split('@')[0];
  const parts = source.split(/[._\-\s]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function ProfileCard() {
  const { user, isAdmin } = useAuth();
  const [profile, setProfile] = useState<{ fullName: string | null; company: string | null; memberSince: string | null } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('users')
          .select('full_name, company, created_at')
          .eq('id', user.id)
          .maybeSingle();
        if (fetchError) throw fetchError;
        if (cancelled) return;
        setProfile({
          fullName: (data?.full_name as string | null) ?? null,
          company: (data?.company as string | null) ?? null,
          memberSince: data?.created_at
            ? new Date(data.created_at as string).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
            : null,
        });
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  if (!user) return null;

  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Profile</h2>
      <div className="mt-4 flex items-center gap-4">
        <Avatar className="h-14 w-14">
          <AvatarFallback className="bg-primary text-primary-foreground text-base font-semibold">
            {getInitials(profile?.fullName ?? null, user.email)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate">{profile?.fullName?.trim() || user.email.split('@')[0]}</p>
            {isAdmin && (
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="h-3 w-3" />
                Admin
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground truncate">{user.email}</p>
        </div>
      </div>
      {error ? (
        <p className="mt-4 text-sm text-muted-foreground">Some profile details could not be loaded.</p>
      ) : !profile ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      ) : (
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          {profile.company?.trim() ? (
            <>
              <dt className="text-muted-foreground">Company</dt>
              <dd>{profile.company}</dd>
            </>
          ) : null}
          {profile.memberSince ? (
            <>
              <dt className="text-muted-foreground">Member since</dt>
              <dd>{profile.memberSince}</dd>
            </>
          ) : null}
        </dl>
      )}
    </div>
  );
}
