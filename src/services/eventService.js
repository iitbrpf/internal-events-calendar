import { supabase } from './supabase';
import { validateBannerFile } from '../utils/validation';

/**
 * Fetch all PUBLISHED events visible on the public institutional calendar.
 * RLS enforces status = 'PUBLISHED' for anonymous visitors at the database level.
 */
export async function fetchPublishedEvents() {
  const { data, error } = await supabase
    .from('events')
    .select(
      `
      id, external_id, title, description, start_date, end_date, location, organizer,
      category, banner_url, registration_url, event_page_url, status, published_at,
      notifications:event_notifications(id, recipient_name, domain_name, duty)
      `
    )
    .eq('status', 'PUBLISHED')
    .order('start_date', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Failed to load published events.');
  }

  return data ?? [];
}

/**
 * Fetch all events for authenticated staff dashboards, including creator metadata
 * and approval history.
 */
export async function fetchAllEvents() {
  const { data, error } = await supabase
    .from('events')
    .select(
      `
      id, external_id, title, description, start_date, end_date, location, organizer,
      category, banner_url, registration_url, event_page_url, status,
      created_by, updated_by, published_at, created_at, updated_at,
      creator:profiles!events_created_by_fkey(id, full_name, role, department),
      editor:profiles!events_updated_by_fkey(id, full_name, role),
      approvals:event_approvals(id, action, comments, created_at, reviewer:profiles!event_approvals_reviewer_id_fkey(id, full_name, role)),
      notifications:event_notifications(id, recipient_name, domain_name, duty)
      `
    )
    .order('start_date', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Failed to load events.');
  }

  return data ?? [];
}

/**
 * Upload an event banner image to the `event-banners` Supabase Storage bucket.
 * Validates MIME type and size client-side; storage bucket & RLS enforce server-side.
 */
export async function uploadEventBanner(file, userId) {
  const validationError = validateBannerFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const extMap = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };
  const ext = extMap[file.type] || 'jpg';
  const uniqueId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  const filePath = `${userId}/${Date.now()}-${uniqueId}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('event-banners')
    .upload(filePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Failed to upload event banner.');
  }

  const { data } = supabase.storage.from('event-banners').getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * Create a new event record. RLS enforces allowed status per role.
 */
export async function createEvent(payload) {
  const { data, error } = await supabase
    .from('events')
    .insert(payload)
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to create event.');
  }

  return data;
}

/**
 * Update an existing event record.
 * RLS + enforce_event_workflow_rules() enforce role boundaries and automatically
 * revert edited PUBLISHED/APPROVED events to PENDING_APPROVAL for non-Super Admin.
 */
export async function updateEvent(eventId, payload) {
  const { data, error } = await supabase
    .from('events')
    .update(payload)
    .eq('id', eventId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update event.');
  }

  return data;
}

/**
 * Delete an event record (SUPER_ADMIN only via RLS).
 */
export async function deleteEvent(eventId) {
  const { error } = await supabase.from('events').delete().eq('id', eventId);
  if (error) {
    throw new Error(error.message || 'Failed to delete event.');
  }
}

/**
 * Workflow RPCs (SECURITY DEFINER in PostgreSQL)
 */
export async function submitEventForApproval(eventId) {
  const { data, error } = await supabase.rpc('submit_event_for_approval', {
    p_event_id: eventId,
  });
  if (error) throw new Error(error.message || 'Failed to submit event for approval.');
  return data;
}

export async function returnRejectedToDraft(eventId) {
  const { data, error } = await supabase.rpc('return_rejected_to_draft', {
    p_event_id: eventId,
  });
  if (error) throw new Error(error.message || 'Failed to return event to draft.');
  return data;
}

export async function approveEvent(eventId, comments = '') {
  const { data, error } = await supabase.rpc('approve_event', {
    p_event_id: eventId,
    p_comments: comments?.trim() || null,
  });
  if (error) throw new Error(error.message || 'Failed to approve event.');
  return data;
}

export async function rejectEvent(eventId, comments) {
  const { data, error } = await supabase.rpc('reject_event', {
    p_event_id: eventId,
    p_comments: comments,
  });
  if (error) throw new Error(error.message || 'Failed to reject event.');
  return data;
}

export async function publishEvent(eventId) {
  const { data, error } = await supabase.rpc('publish_event', {
    p_event_id: eventId,
  });
  if (error) throw new Error(error.message || 'Failed to publish event.');
  return data;
}

/**
 * Create (no eventId) or change an event and put it live in one step.
 * Needs the publish privilege; only the fields in `values` are changed.
 */
export async function saveAndPublishEvent(values, eventId = null) {
  const { data, error } = await supabase.rpc('save_and_publish_event', {
    p_values: values,
    p_event_id: eventId,
  });
  if (error) throw new Error(error.message || 'Failed to publish event.');
  return data;
}

/**
 * Change Request Queue (Option A):
 * Keeps PUBLISHED events live while edits by PIC/CEO are reviewed by Marketing/Super Admin.
 */
export async function fetchChangeRequests(limit = 100) {
  const { data, error } = await supabase
    .from('event_change_requests')
    .select(
      `
      id, event_id, base_version, previous_values, proposed_values, change_note,
      status, review_comments, created_at, reviewed_at,
      event:events!event_change_requests_event_id_fkey(id, title, start_date, end_date, location, status, version),
      requester:profiles!event_change_requests_requested_by_fkey(id, full_name, role, department),
      reviewer:profiles!event_change_requests_reviewed_by_fkey(id, full_name, role)
      `
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || 'Failed to load change requests.');
  }

  return data ?? [];
}

export async function proposeEventChange(eventId, proposedValues, changeNote = '') {
  const { data, error } = await supabase.rpc('propose_event_change', {
    p_event_id: eventId,
    p_proposed_values: proposedValues,
    p_change_note: changeNote?.trim() || null,
  });
  if (error) throw new Error(error.message || 'Failed to submit change request.');
  return data;
}

export async function approveChangeRequest(requestId, comments = '') {
  const { data, error } = await supabase.rpc('approve_change_request', {
    p_request_id: requestId,
    p_comments: comments?.trim() || null,
  });
  if (error) throw new Error(error.message || 'Failed to approve change request.');
  return data;
}

export async function rejectChangeRequest(requestId, comments) {
  const { data, error } = await supabase.rpc('reject_change_request', {
    p_request_id: requestId,
    p_comments: comments,
  });
  if (error) throw new Error(error.message || 'Failed to reject change request.');
  return data;
}

/**
 * Trigger the server-side `sync-aspire-events` Edge Function to fetch
 * https://iitbresearchpark.com/data/events.json and upsert into Supabase.
 */
export async function syncAspireEventsFeed() {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Your session has expired. Please sign out and sign in again.');
  }

  const { data, error } = await supabase.functions.invoke('sync-aspire-events', {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: {},
  });

  if (error) {
    let detailedMessage = error.message;
    try {
      if (error.context && typeof error.context.json === 'function') {
        const errBody = await error.context.json();
        if (errBody?.error || errBody?.message) {
          detailedMessage = errBody.error || errBody.message;
        }
      } else if (error.context && typeof error.context.text === 'function') {
        const errText = await error.context.text();
        if (errText) detailedMessage = errText;
      }
    } catch {
      // Fallback
    }
    const status = error.context?.status ? ` (HTTP ${error.context.status})` : '';
    throw new Error(`${detailedMessage}${status}`);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}

/**
 * Fetch audit logs (SUPER_ADMIN only via RLS).
 */
export async function fetchAuditLogs(limit = 100) {
  const { data, error } = await supabase
    .from('audit_logs')
    .select(
      `
      id, action, entity_type, entity_id, old_values, new_values, created_at,
      actor:profiles!audit_logs_user_id_fkey(id, full_name, email, role)
      `
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(error.message || 'Failed to load audit logs.');
  }

  return data ?? [];
}
