// ============================================================================
// Supabase Edge Function: sync-aspire-events
// Fetches https://iitbresearchpark.com/data/events.json and, matching on
// external_id, inserts new events and updates ones whose details changed.
// Existing events keep their status, publish date and creator.
//
// Authorized triggers:
// 1. Super Admin manual click: Authorization: Bearer <user_jwt>
// 2. Daily 9:00 AM IST Cron:   x-cron-secret: <SYNC_CRON_SECRET>
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const FEED_URL = 'https://iitbresearchpark.com/data/events.json';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function cleanDescription(str = ''): string | null {
  const cleaned = String(str)
    .replace(/\\n/g, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&bull;/gi, '•')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned || null;
}

function parseTimeRange(timeStr = ''): { start: string; end: string } {
  const to24 = (h: string, m: string, ap: string) => {
    let hour = Number(h);
    const upper = ap.toUpperCase();
    if (upper === 'PM' && hour !== 12) hour += 12;
    if (upper === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${m}`;
  };

  const range = String(timeStr).match(
    /(\d{1,2}):(\d{2})\s*(AM|PM)\s*(?:to|-|–)\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i
  );
  if (range) {
    return { start: to24(range[1], range[2], range[3]), end: to24(range[4], range[5], range[6]) };
  }
  const single = String(timeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (single) {
    return { start: to24(single[1], single[2], single[3]), end: '17:00' };
  }
  return { start: '09:00', end: '17:00' };
}

function inferCategory(title = ''): string {
  const t = title.toLowerCase();
  if (t.includes('workshop')) return 'WORKSHOP';
  if (
    t.includes('conference') ||
    t.includes('summit') ||
    t.includes('conclave') ||
    t.includes('expo') ||
    t.includes('fest')
  ) {
    return 'CONFERENCE';
  }
  if (t.includes('seminar') || t.includes('dialogue') || t.includes('pitch')) return 'SEMINAR';
  return 'EVENT';
}

function normalizeUrl(url: unknown): string | null {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (!trimmed || trimmed === '#' || trimmed.startsWith('/')) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function isValidDateStr(d: unknown): d is string {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim());
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const cronSecret = Deno.env.get('SYNC_CRON_SECRET');

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Authenticate either via Cron Secret OR Super Admin JWT
    const providedCronSecret = req.headers.get('x-cron-secret');
    let triggerType: 'cron' | 'manual' = 'manual';
    let actorId: string | null = null;

    if (cronSecret && providedCronSecret && providedCronSecret === cronSecret) {
      triggerType = 'cron';
    } else {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
        return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
      }

      const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
      const {
        data: { user: caller },
        error: callerError,
      } = await adminClient.auth.getUser(jwt);

      if (callerError || !caller) {
        return jsonResponse({ error: callerError?.message || 'Invalid or expired session.' }, 401);
      }

      const { data: callerProfile, error: profileError } = await adminClient
        .from('profiles')
        .select('id, role, is_active, permissions')
        .eq('id', caller.id)
        .single();

      const authorized =
        callerProfile?.is_active === true &&
        (callerProfile.role === 'SUPER_ADMIN' ||
          Boolean((callerProfile.permissions as Record<string, unknown> | null)?.can_manage_users));

      if (profileError || !authorized) {
        return jsonResponse({ error: 'Forbidden: Super Admin access required to sync events.' }, 403);
      }

      actorId = caller.id;
    }

    // 2. Fetch live JSON feed from iitbresearchpark.com
    const feedRes = await fetch(FEED_URL, {
      headers: { Accept: 'application/json' },
    });

    if (!feedRes.ok) {
      return jsonResponse(
        { error: `Failed to fetch ${FEED_URL} (HTTP ${feedRes.status}).` },
        502
      );
    }

    const feed = await feedRes.json();

    // Order prioritizes richer entries (upcoming > calendarOnly > past > archives)
    const combined: Record<string, unknown>[] = [
      ...(Array.isArray(feed.upcoming) ? feed.upcoming : []),
      ...(Array.isArray(feed.calendarOnly) ? feed.calendarOnly : []),
      ...(Array.isArray(feed.past) ? feed.past : []),
      ...(Array.isArray(feed.archives) ? feed.archives : []),
    ];

    // Deduplicate by id while merging missing fields
    const byId = new Map<string, Record<string, unknown>>();
    for (const item of combined) {
      const id = String(item?.id ?? '').trim();
      if (!id || !item?.title || !isValidDateStr(item?.date)) continue;
      if (!byId.has(id)) {
        byId.set(id, { ...item });
      } else {
        const existing = byId.get(id)!;
        byId.set(id, {
          ...item,
          ...existing,
          endDate: existing.endDate || item.endDate,
          time: existing.time || item.time,
          venue: existing.venue || item.venue,
          cta: existing.cta || item.cta,
          link: existing.link || item.link,
          image: existing.image || item.image,
          images: existing.images || item.images,
        });
      }
    }

    // Resolve default creator for cron runs
    let defaultCreatorId = actorId;
    if (!defaultCreatorId) {
      const { data: adminRow } = await adminClient
        .from('profiles')
        .select('id')
        .eq('role', 'SUPER_ADMIN')
        .order('created_at', { ascending: true })
        .limit(1)
        .single();
      defaultCreatorId = adminRow?.id ?? null;
    }

    const nowIso = new Date().toISOString();
    const upsertRows = Array.from(byId.values()).map((ev) => {
      const times = parseTimeRange(String(ev.time ?? ''));
      const startDateStr = String(ev.date).trim();
      const endDateStr = isValidDateStr(ev.endDate) ? String(ev.endDate).trim() : startDateStr;
      let startIso = `${startDateStr}T${times.start}:00+05:30`;
      let endIso = `${endDateStr}T${times.end}:00+05:30`;

      if (new Date(endIso).getTime() < new Date(startIso).getTime()) {
        endIso = `${endDateStr}T23:59:00+05:30`;
      }

      const imagesArr = Array.isArray(ev.images) ? ev.images : [];
      const bannerUrl = normalizeUrl(ev.image || imagesArr[0]);
      const regUrl = normalizeUrl(ev.link);
      const pageUrl = normalizeUrl(ev.cta);
      const title = String(ev.title).trim();

      return {
        external_id: String(ev.id).trim(),
        title,
        description: cleanDescription(String(ev.description ?? '')),
        start_date: startIso,
        end_date: endIso,
        location: ev.venue ? String(ev.venue).trim() : null,
        organizer: ev.organizer
          ? String(ev.organizer).trim()
          : 'ASPIRE – IIT Bombay Research Park Foundation',
        category: inferCategory(title),
        banner_url: bannerUrl,
        registration_url: regUrl,
        event_page_url: pageUrl,
        status: 'PUBLISHED',
        published_at: nowIso,
        created_by: defaultCreatorId,
        updated_by: actorId,
      };
    });

    if (upsertRows.length === 0) {
      return jsonResponse({ synced: 0, message: 'No valid events found in feed.' }, 200);
    }

    // Compare with what is already stored so unchanged events are left alone
    // (no reset publish dates, no republishing, no daily audit-log noise).
    const contentFields = [
      'title',
      'description',
      'location',
      'organizer',
      'category',
      'banner_url',
      'registration_url',
      'event_page_url',
    ] as const;

    const existingById = new Map<string, Record<string, unknown>>();
    const ids = upsertRows.map((r) => r.external_id);
    for (let i = 0; i < ids.length; i += 100) {
      const { data: existingRows, error: existingError } = await adminClient
        .from('events')
        .select(`id, external_id, start_date, end_date, ${contentFields.join(', ')}`)
        .in('external_id', ids.slice(i, i + 100));
      if (existingError) {
        return jsonResponse({ error: existingError.message }, 400);
      }
      for (const row of (existingRows ?? []) as unknown as Record<string, unknown>[]) {
        existingById.set(String(row.external_id), row);
      }
    }

    const newRows = upsertRows.filter((r) => !existingById.has(r.external_id));
    if (newRows.length > 0) {
      const { error: insertError } = await adminClient.from('events').insert(newRows);
      if (insertError) {
        return jsonResponse({ error: insertError.message }, 400);
      }
    }

    let updatedCount = 0;
    for (const row of upsertRows) {
      const current = existingById.get(row.external_id);
      if (!current) continue;

      const changes: Record<string, unknown> = {};
      for (const field of contentFields) {
        if ((current[field] ?? null) !== (row[field] ?? null)) changes[field] = row[field];
      }
      for (const field of ['start_date', 'end_date'] as const) {
        if (new Date(String(current[field])).getTime() !== new Date(row[field]).getTime()) {
          changes[field] = row[field];
        }
      }
      if (Object.keys(changes).length === 0) continue;

      const { error: updateError } = await adminClient
        .from('events')
        .update({ ...changes, updated_by: actorId })
        .eq('id', current.id);
      if (updateError) {
        return jsonResponse({ error: `${row.title}: ${updateError.message}` }, 400);
      }
      updatedCount++;
    }

    // 3. Log sync run in audit_logs
    await adminClient.from('audit_logs').insert({
      user_id: actorId,
      action: 'EVENTS_SYNCED_FROM_FEED',
      entity_type: 'EVENT',
      entity_id: null,
      old_values: null,
      new_values: {
        source_url: FEED_URL,
        trigger: triggerType,
        synced_count: upsertRows.length,
        inserted_count: newRows.length,
        updated_count: updatedCount,
        synced_at: nowIso,
      },
    });

    return jsonResponse(
      {
        synced: upsertRows.length,
        inserted: newRows.length,
        updated: updatedCount,
        trigger: triggerType,
        source: FEED_URL,
        synced_at: nowIso,
      },
      200
    );
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected sync error.' },
      500
    );
  }
});
