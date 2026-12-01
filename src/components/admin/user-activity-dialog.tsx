"use client";

import { Activity, CalendarDays, Download, FolderOpen, Globe2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { ActivityEvent } from '@/lib/user-activity';

export interface ActivityUser {
  id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  created_at: string;
}

export interface ActivitySnapshot {
  id: string;
  user_id: string | null;
  session_id: string;
  screen_name: string;
  download_type: string;
  filename: string;
  created_at: string;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  page_view: 'Page visit',
  tool_view: 'Tool opened',
  tab_view: 'Workspace tab',
  project_open: 'Project opened',
  project_create: 'Project started',
  project_save: 'Project saved',
  download: 'Download',
};

const DOWNLOAD_LABELS: Record<string, string> = {
  'wiring-diagram': 'Wiring Diagram',
  'raster-slice': 'Raster Slice',
  'composite-wiring-diagram': 'Composite Wiring',
  'project-file': 'Project File',
  'grid-png': 'Grid PNG',
  'raster-full': 'Full Raster PNG',
  'wall-layout': 'Wall Layout',
};

function formatEventTime(value: string): string {
  return new Date(value).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function eventDetails(event: ActivityEvent): string[] {
  const data = event.event_data ?? {};
  const details: string[] = [];
  const projectName = typeof data.projectName === 'string' ? data.projectName : null;
  const screenName = typeof data.screenName === 'string' ? data.screenName : null;
  const tab = typeof data.tab === 'string' ? data.tab : null;
  const pagePath = event.page_path;
  if (projectName) details.push(`Project: ${projectName}`);
  if (screenName) details.push(`Screen: ${screenName}`);
  if (tab) details.push(`Tab: ${tab}`);
  if (pagePath) details.push(pagePath);
  return details;
}

export function UserActivityDialog({
  user,
  events,
  snapshots,
  onClose,
}: {
  user: ActivityUser;
  events: ActivityEvent[];
  snapshots: ActivitySnapshot[];
  onClose: () => void;
}) {
  const timeline = [
    ...events.map(event => ({
      id: `event-${event.id}`,
      createdAt: event.created_at,
      type: EVENT_TYPE_LABELS[event.event_type] ?? event.event_type,
      title: event.event_name,
      details: eventDetails(event),
      icon: event.event_type === 'download' ? Download : event.event_type.includes('project') ? FolderOpen : Activity,
      badgeClass: event.event_type === 'download' ? 'border-blue-500/30 bg-blue-500/10 text-blue-400' : 'border-border bg-muted/40 text-muted-foreground',
    })),
    ...snapshots.map(snapshot => ({
      id: `snapshot-${snapshot.id}`,
      createdAt: snapshot.created_at,
      type: 'Download artifact',
      title: DOWNLOAD_LABELS[snapshot.download_type] ?? snapshot.download_type ?? 'Download',
      details: [snapshot.screen_name || snapshot.filename || 'Generated file', snapshot.filename].filter(Boolean),
      icon: Download,
      badgeClass: 'border-blue-500/30 bg-blue-500/10 text-blue-400',
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const lastActive = timeline[0]?.createdAt ?? user.created_at;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <section className="flex max-h-[min(760px,90vh)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl" onClick={event => event.stopPropagation()}>
        <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Activity className="h-4 w-4" /></div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold">User activity</h2>
                <p className="truncate text-xs text-muted-foreground">{user.full_name ?? user.email}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{user.email}{user.company ? ` · ${user.company}` : ''}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close activity details"><X className="h-4 w-4" /></Button>
        </header>

        <div className="grid grid-cols-3 gap-3 border-b border-border px-6 py-4">
          <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-xl font-semibold">{timeline.length}</p><p className="text-[11px] text-muted-foreground">Recorded events</p></div>
          <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-xl font-semibold">{snapshots.length}</p><p className="text-[11px] text-muted-foreground">Downloads</p></div>
          <div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-xs font-medium leading-5">{formatEventTime(lastActive)}</p><p className="text-[11px] text-muted-foreground">Last active</p></div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {timeline.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center text-sm text-muted-foreground">No recorded activity for this user yet.</div>
          ) : (
            <div className="relative space-y-4 before:absolute before:bottom-4 before:left-[17px] before:top-4 before:w-px before:bg-border">
              {timeline.map(item => {
                const Icon = item.icon;
                return (
                  <article key={item.id} className="relative flex gap-3">
                    <div className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground"><Icon className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1 rounded-xl border border-border bg-muted/15 px-4 py-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0"><p className="font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{formatEventTime(item.createdAt)}</p></div>
                        <Badge variant="outline" className={`text-[10px] ${item.badgeClass}`}>{item.type}</Badge>
                      </div>
                      {item.details.length > 0 && <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">{item.details.map((detail, index) => <span key={`${item.id}-${index}`} className="inline-flex items-center gap-1"><Globe2 className="h-3 w-3 opacity-60" />{detail}</span>)}</div>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-6 py-4 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" /> Joined {new Date(user.created_at).toLocaleDateString()}<Button variant="outline" size="sm" className="ml-auto" onClick={onClose}>Close</Button></footer>
      </section>
    </div>
  );
}
