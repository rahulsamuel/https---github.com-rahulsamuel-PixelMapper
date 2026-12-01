import { supabase } from '@/lib/supabase/client';

export interface ActivityEvent {
  id: string;
  user_id: string;
  event_type: string;
  event_name: string;
  page_path: string | null;
  session_id: string | null;
  event_data: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

const SESSION_STORAGE_KEY = 'mapmyled-activity-session';

function getActivitySessionId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (stored) return stored;
    const next = crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return null;
  }
}

export async function trackActivity(
  eventType: string,
  eventData: Record<string, unknown> = {},
): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return;

    const response = await fetch('/api/track', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        eventType,
        eventData: {
          ...eventData,
          sessionId: eventData.sessionId ?? getActivitySessionId(),
        },
      }),
    });

    if (!response.ok) {
      console.error('Activity tracking request failed:', response.status);
    }
  } catch (error) {
    console.error('Failed to track activity:', error);
  }
}
