import { supabase } from './supabase';
import { formatFullDateRange, formatTimeInTimeZone } from '../utils/dateUtils';

/** Escape LIKE wildcards so "a_b@x" only matches that exact address. */
function exactIlike(value) {
  return value.trim().replace(/[\\%_]/g, '\\$&');
}

export async function fetchJobDomainsWithMembers() {
  const { data, error } = await supabase
    .from('job_domains')
    .select(
      `
      id, name, description, created_at,
      members:domain_members(id, domain_id, full_name, email, designation, created_at)
      `
    )
    .order('name', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Failed to load job domains.');
  }

  return (data ?? []).map((d) => ({
    ...d,
    members: (d.members ?? []).sort((a, b) => a.full_name.localeCompare(b.full_name)),
  }));
}

/**
 * Everyone who can be given a duty: the Teams & Domains directory plus any active
 * staff account that is not listed there.
 */
export async function fetchDutyDirectory() {
  const [domains, staff] = await Promise.all([
    fetchJobDomainsWithMembers(),
    supabase.from('profiles').select('id, full_name, email, department').eq('is_active', true),
  ]);
  if (staff.error) throw new Error(staff.error.message || 'Failed to load staff.');

  const listed = new Set(domains.flatMap((d) => d.members.map((m) => m.email.toLowerCase())));
  const others = (staff.data ?? []).filter((p) => p.email && !listed.has(p.email.toLowerCase()));
  if (others.length === 0) return domains;
  return [...domains, { id: 'other-staff', name: 'Other staff', members: others }];
}

export async function createJobDomain({ name, description }) {
  const { data, error } = await supabase
    .from('job_domains')
    .insert({
      name: name.trim(),
      description: description?.trim() || null,
    })
    .select('id, name, description, created_at')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to create job domain.');
  }

  return { ...data, members: [] };
}

export async function deleteJobDomain(domainId) {
  const { error } = await supabase.from('job_domains').delete().eq('id', domainId);
  if (error) {
    throw new Error(error.message || 'Failed to delete job domain.');
  }
}

export async function addDomainMember({ domain_id, full_name, email, designation }) {
  const { data, error } = await supabase
    .from('domain_members')
    .insert({
      domain_id,
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      designation: designation?.trim() || null,
    })
    .select('id, domain_id, full_name, email, designation, created_at')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to add member to job domain.');
  }

  return data;
}

export async function removeDomainMember(memberId) {
  const { error } = await supabase.from('domain_members').delete().eq('id', memberId);
  if (error) {
    throw new Error(error.message || 'Failed to remove member.');
  }
}

/**
 * Resolve unique recipient list from selected whole domains + individual members.
 */
export function resolveNotificationRecipients({
  domains = [],
  selectedDomainIds = [],
  selectedMemberIds = [],
}) {
  const domainSet = new Set(selectedDomainIds);
  const memberSet = new Set(selectedMemberIds);
  const byEmail = new Map();

  for (const domain of domains) {
    const wholeDomainSelected = domainSet.has(domain.id);
    for (const member of domain.members || []) {
      if (wholeDomainSelected || memberSet.has(member.id)) {
        const emailKey = member.email.toLowerCase();
        if (!byEmail.has(emailKey)) {
          byEmail.set(emailKey, {
            full_name: member.full_name,
            email: member.email,
            domain_name: wholeDomainSelected
              ? `${domain.name} (Team)`
              : member.department || domain.name,
          });
        }
      }
    }
  }

  return Array.from(byEmail.values());
}

/**
 * Sends event & duty assignment email notifications via the server-side
 * `send-event-notifications` Edge Function (Microsoft 365 / Graph API).
 * Falls back to logging SIMULATED_SENT only when the Edge Function is not deployed
 * or unreachable. Any error it reports is thrown so callers can tell the user.
 */
export async function sendDummyEventNotifications({
  event,
  domains = [],
  selectedDomainIds = [],
  selectedMemberIds = [],
  dutiesByEmail = {},
  senderId,
}) {
  const recipients = resolveNotificationRecipients({
    domains,
    selectedDomainIds,
    selectedMemberIds,
  });

  if (recipients.length === 0 || !event?.id) {
    return { count: 0, sent: 0, simulated: 0, failed: 0, mode: 'NONE', recipients: [] };
  }

  const dateRange = formatFullDateRange(event);
  const startTime = formatTimeInTimeZone(event.start_date);

  const enrichedRecipients = recipients.map((r) => ({
    ...r,
    duty: (dutiesByEmail[r.email.toLowerCase()] || '').trim() || null,
  }));

  // 1. Server-side Edge Function (Microsoft 365 / Outlook Graph API). The current
  //    version reads event details from the database and only uses event.id here; the
  //    other fields keep an older deployed version working.
  const { data, error: invokeError } = await supabase.functions.invoke(
    'send-event-notifications',
    {
      body: {
        event: {
          id: event.id,
          title: event.title,
          description: event.description || null,
          location: event.location || null,
          event_page_url: event.event_page_url || null,
          registration_url: event.registration_url || null,
        },
        dateRange,
        startTime,
        recipients: enrichedRecipients,
      },
    }
  );

  if (!invokeError) {
    if (data?.error) throw new Error(data.error);
    return {
      count: data?.count ?? enrichedRecipients.length,
      sent: data?.sent ?? 0,
      simulated: data?.simulated ?? 0,
      failed: data?.failed ?? 0,
      mode: data?.mode || 'GRAPH_SENT',
      recipients: enrichedRecipients,
    };
  }

  // A response other than 404 means the function ran and refused or failed
  const httpStatus = invokeError.context?.status;
  if (httpStatus && httpStatus !== 404) {
    const body = await invokeError.context.json().catch(() => null);
    throw new Error(body?.error || invokeError.message);
  }

  // 2. Fallback: log as SIMULATED_SENT directly in public.event_notifications
  const rows = enrichedRecipients.map((r) => {
    const subject = r.duty
      ? `[ASPIRE Duty Assigned] ${event.title}`
      : `[ASPIRE Event] ${event.title}`;
    const message = r.duty
      ? `You have been assigned the responsibility "${r.duty}" for "${event.title}" on ${dateRange} at ${startTime}${
          event.location ? ` (${event.location})` : ''
        }.`
      : `You have been included in "${event.title}" on ${dateRange} at ${startTime}${
          event.location ? ` (${event.location})` : ''
        }.`;

    return {
      event_id: event.id,
      recipient_name: r.full_name,
      recipient_email: r.email,
      domain_name: r.domain_name,
      duty: r.duty,
      subject,
      message,
      status: 'SIMULATED_SENT',
      is_read: false,
      sent_by: senderId,
    };
  });

  const { error } = await supabase.from('event_notifications').insert(rows);
  if (error) {
    throw new Error(error.message || 'Failed to log email notifications.');
  }

  return {
    count: rows.length,
    sent: 0,
    simulated: rows.length,
    failed: 0,
    mode: 'SIMULATED',
    recipients: enrichedRecipients,
  };
}

export async function fetchEventNotifications(limit = 50) {
  const { data, error } = await supabase
    .from('event_notifications')
    .select(
      `
      id, recipient_name, recipient_email, domain_name, duty, subject, message, status, is_read, created_at,
      event:events!event_notifications_event_id_fkey(id, title),
      sender:profiles!event_notifications_sent_by_fkey(id, full_name)
      `
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || 'Failed to load email notification logs.');
  }

  return data ?? [];
}

/**
 * Fetch notifications & duty assignments for the currently logged-in user (by email).
 */
export async function fetchMyNotifications(userEmail, limit = 30) {
  if (!userEmail) return [];
  const { data, error } = await supabase
    .from('event_notifications')
    .select(
      `
      id, recipient_name, recipient_email, domain_name, duty, subject, message, status, is_read, created_at,
      event:events!event_notifications_event_id_fkey(id, title, start_date, end_date, location),
      sender:profiles!event_notifications_sent_by_fkey(id, full_name)
      `
    )
    .ilike('recipient_email', exactIlike(userEmail))
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || 'Failed to load your notifications.');
  }

  return data ?? [];
}

export async function markNotificationRead(notificationId) {
  const { error } = await supabase
    .from('event_notifications')
    .update({ is_read: true })
    .eq('id', notificationId);

  if (error) {
    throw new Error(error.message || 'Failed to mark notification as read.');
  }
}

export async function markAllNotificationsRead(userEmail) {
  if (!userEmail) return;
  const { error } = await supabase
    .from('event_notifications')
    .update({ is_read: true })
    .ilike('recipient_email', exactIlike(userEmail))
    .eq('is_read', false);

  if (error) {
    throw new Error(error.message || 'Failed to mark all notifications as read.');
  }
}
