import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { plainText } from '@/lib/validation/fields';
import { clientIp, isRateLimited } from '@/lib/rate-limit';
import { getSupabaseUserClient } from '@/lib/supabase/server';

const TRACKED_TYPES = new Set([
  'wiring-diagram',
  'raster-slice',
  'composite-wiring-diagram',
  'project-file',
]);

const MAX_PROJECT_DATA_CHARS = 2_000_000;
const MAX_ACTIVITY_DATA_CHARS = 20_000;

const bodySchema = z.object({
  eventType: plainText(50, 1),
  eventData: z.record(z.unknown()),
});

const downloadEventSchema = z.object({
  type: plainText(50).optional(),
  thumbnail: z.string().max(5_000_000).optional(),
  sessionId: plainText(100).optional(),
  screenName: plainText(200).optional(),
  gridWidth: z.number().int().min(0).max(100_000).optional(),
  gridHeight: z.number().int().min(0).max(100_000).optional(),
  projectData: z.unknown().optional().refine(
    v => v === undefined || JSON.stringify(v).length <= MAX_PROJECT_DATA_CHARS,
    { message: 'Project data is too large.' },
  ),
  filename: plainText(255).optional(),
});

export async function POST(req: NextRequest) {
  try {
    if (await isRateLimited('track', clientIp(req.headers), 120, 600)) {
      return NextResponse.json({ message: 'Too many requests' }, { status: 429 });
    }

    const body = bodySchema.safeParse(await req.json().catch(() => null));
    if (!body.success) {
      return NextResponse.json({ message: 'Missing required event data' }, { status: 400 });
    }
    const { eventType, eventData } = body.data;
    const authorization = req.headers.get('authorization');
    const accessToken = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : null;
    if (!accessToken) {
      return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
    }

    const trackingClient = getSupabaseUserClient(accessToken);
    const { data: { user }, error: authError } = await trackingClient.auth.getUser(accessToken);
    if (authError || !user) {
      return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
    }
    const userId = user.id;
    const rawActivityData = Object.fromEntries(
      Object.entries(eventData).filter(([key]) => key !== 'thumbnail' && key !== 'projectData').slice(0, 50),
    );
    const serializedActivityData = JSON.stringify(rawActivityData);
    const activityData = serializedActivityData.length <= MAX_ACTIVITY_DATA_CHARS
      ? rawActivityData
      : { summary: 'Some event details were omitted because they exceeded the activity log limit.' };
    const getText = (value: unknown, maxLength: number): string | null => {
      if (typeof value !== 'string') return null;
      const trimmed = value.trim();
      return trimmed ? trimmed.slice(0, maxLength) : null;
    };
    const activityName = getText(eventData.name, 120) ?? eventType.replace(/[-_]+/g, ' ');
    const activityPagePath = getText(eventData.pagePath, 200);
    const activitySessionId = getText(eventData.sessionId, 100);
    const { error: activityError } = await trackingClient.from('user_activity_events').insert({
      user_id: userId,
      event_type: eventType,
      event_name: activityName,
      page_path: activityPagePath,
      session_id: activitySessionId,
      event_data: activityData,
      ip_address: clientIp(req.headers),
    });
    if (activityError) console.error('Activity event insert failed:', activityError.message);

    if (eventType === 'download') {
      const parsed = downloadEventSchema.safeParse(eventData);
      if (!parsed.success) {
        return NextResponse.json({ message: 'Invalid event data' }, { status: 400 });
      }
      const {
        type, thumbnail, sessionId,
        screenName, gridWidth, gridHeight, projectData, filename,
      } = parsed.data;

      if (type && TRACKED_TYPES.has(type)) {
        const { error: snapshotError } = await trackingClient.from('pixel_map_snapshots').insert({
          user_id: userId,
          session_id: sessionId ?? '',
          screen_name: screenName ?? filename ?? type,
          grid_width: gridWidth ?? 0,
          grid_height: gridHeight ?? 0,
          thumbnail: thumbnail ?? '',
          project_data: projectData ?? null,
          download_type: type,
          filename: filename ?? '',
          ip_address: clientIp(req.headers),
        });
        if (snapshotError) console.error('Snapshot insert failed:', snapshotError.message);
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error tracking event:', error);
    return NextResponse.json({ message: 'Failed to track event' }, { status: 500 });
  }
}
