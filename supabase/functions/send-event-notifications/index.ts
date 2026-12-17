// ============================================================================
// Supabase Edge Function: send-event-notifications
// Sends ASPIRE event & duty assignment emails via Microsoft 365 / Graph API
// and logs every delivery in public.event_notifications.
//
// Required Supabase Edge Function Secrets (set in Dashboard -> Edge Functions -> Secrets):
//   MS_TENANT_ID      - Microsoft Entra ID (Azure AD) Directory (tenant) ID
//   MS_CLIENT_ID      - App Registration Application (client) ID
//   MS_CLIENT_SECRET  - App Registration Client Secret value
//   MAIL_FROM         - Official sender mailbox (e.g. marcom.team@iitbresearchpark.com)
//
// Required Azure Permission:
//   Microsoft Graph -> Application permission -> Mail.Send (with Admin Consent)
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const TIME_ZONE = 'Asia/Kolkata';

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

function isSafeHttpUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function buildEmailHtml({
  recipientName,
  domainName,
  duty,
  eventTitle,
  dateRange,
  startTime,
  location,
  description,
  eventPageUrl,
  registrationUrl,
  senderName,
}: {
  recipientName: string;
  domainName: string | null;
  duty: string | null;
  eventTitle: string;
  dateRange: string;
  startTime: string;
  location: string | null;
  description: string | null;
  eventPageUrl: string | null;
  registrationUrl: string | null;
  senderName: string;
}): string {
  const safeEventPage = isSafeHttpUrl(eventPageUrl);
  const safeRegUrl = isSafeHttpUrl(registrationUrl);

  const dutyBlock = duty
    ? `
      <div style="margin:20px 0;padding:16px 18px;border-radius:12px;background:#fdf5f8;border:1px solid #ecc6d6;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#b85478;margin-bottom:6px;">
          Your Assigned Job Responsibility / Duty
        </div>
        <div style="font-size:15px;font-weight:700;color:#1b2e4b;line-height:1.45;">
          ${escapeHtml(duty)}
        </div>
      </div>
    `
    : '';

  const buttonsHtml =
    safeRegUrl || safeEventPage
      ? `
        <div style="margin-top:22px;">
          ${
            safeRegUrl
              ? `<a href="${escapeHtml(safeRegUrl)}" style="display:inline-block;background:#b85478;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;margin-right:10px;">Register / RSVP</a>`
              : ''
          }
          ${
            safeEventPage
              ? `<a href="${escapeHtml(safeEventPage)}" style="display:inline-block;background:#1b2e4b;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;">Explore Event</a>`
              : ''
          }
        </div>
      `
      : '';

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background:#f6f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b2e4b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f7fb;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e7ebf2;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:#1b2e4b;padding:22px 28px;">
              <img src="https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/brand-logo/aspire-logo.png" alt="ASPIRE" height="34" style="display:block;height:34px;width:auto;background:#ffffff;padding:5px 10px;border-radius:8px;" />
              <div style="margin-top:12px;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#fce7f0;">
                ${duty ? 'Event Duty Assignment' : 'Institutional Event Notification'}
              </div>
              <div style="margin-top:4px;font-size:20px;font-weight:800;color:#ffffff;line-height:1.3;">
                ${escapeHtml(eventTitle)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 12px;font-size:14px;color:#334155;">
                Hello <strong>${escapeHtml(recipientName)}</strong>${domainName ? ` (${escapeHtml(domainName)})` : ''},
              </p>
              <p style="margin:0;font-size:14px;color:#475569;line-height:1.6;">
                ${
                  duty
                    ? `You have been assigned a responsibility for <strong>${escapeHtml(eventTitle)}</strong> by ${escapeHtml(senderName)}.`
                    : `You have been included in <strong>${escapeHtml(eventTitle)}</strong> by ${escapeHtml(senderName)}.`
                }
              </p>

              ${dutyBlock}

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px;background:#f8f9fc;border:1px solid #e7ebf2;border-radius:12px;">
                <tr>
                  <td style="padding:16px 18px;font-size:13px;color:#334155;line-height:1.7;">
                    <div><strong style="color:#1b2e4b;">Date:</strong> ${escapeHtml(dateRange)}</div>
                    ${startTime ? `<div><strong style="color:#1b2e4b;">Start Time (IST):</strong> ${escapeHtml(startTime)}</div>` : ''}
                    ${location ? `<div><strong style="color:#1b2e4b;">Venue:</strong> ${escapeHtml(location)}</div>` : ''}
                  </td>
                </tr>
              </table>

              ${
                description
                  ? `<p style="margin:18px 0 0;font-size:13px;color:#5f6c80;line-height:1.6;white-space:pre-line;">${escapeHtml(description.slice(0, 600))}${description.length > 600 ? '...' : ''}</p>`
                  : ''
              }

              ${buttonsHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background:#fafbfd;border-top:1px solid #eef1f6;font-size:11px;color:#8a94a6;">
              ASPIRE &ndash; IIT Bombay Research Park Foundation &bull; Internal Event Calendar System
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

async function getMicrosoftGraphToken(
  tenantId: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(
      `Microsoft OAuth token error: ${json.error_description || json.error || res.statusText}`
    );
  }

  return json.access_token as string;
}

async function sendViaMicrosoftGraph({
  accessToken,
  mailFrom,
  toEmail,
  toName,
  subject,
  htmlContent,
}: {
  accessToken: string;
  mailFrom: string;
  toEmail: string;
  toName: string;
  subject: string;
  htmlContent: string;
}): Promise<void> {
  const sendUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailFrom)}/sendMail`;
  const res = await fetch(sendUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        subject,
        body: {
          contentType: 'HTML',
          content: htmlContent,
        },
        toRecipients: [
          {
            emailAddress: {
              address: toEmail,
              name: toName,
            },
          },
        ],
      },
      saveToSentItems: true,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Graph sendMail failed (HTTP ${res.status}): ${errText.slice(0, 300)}`);
  }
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

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
      return jsonResponse({ error: 'Missing Authorization Bearer token.' }, 401);
    }

    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Verify caller identity
    const {
      data: { user: caller },
      error: callerError,
    } = await adminClient.auth.getUser(jwt);

    if (callerError || !caller) {
      return jsonResponse({ error: callerError?.message || 'Invalid or expired session.' }, 401);
    }

    // 2. Verify active staff profile with create or edit privileges
    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, full_name, role, is_active, permissions')
      .eq('id', caller.id)
      .single();

    if (profileError || !callerProfile?.is_active) {
      return jsonResponse({ error: 'Forbidden: active staff account required.' }, 403);
    }

    const callerPermissions = (callerProfile.permissions ?? {}) as Record<string, unknown>;
    if (
      callerProfile.role !== 'SUPER_ADMIN' &&
      !callerPermissions.can_create_events &&
      !callerPermissions.can_edit_events &&
      !callerPermissions.can_publish_events
    ) {
      return jsonResponse(
        { error: 'Forbidden: create, edit or publish event privilege required to send notifications.' },
        403
      );
    }

    // 3. Parse payload. The client only chooses WHICH event, WHICH directory members
    //    and their duties: event details and addresses always come from the database,
    //    so this function cannot be used to send arbitrary mail from MAIL_FROM.
    const payload = await req.json();
    const eventId = String(payload?.event?.id ?? '').trim();
    const requested: Record<string, unknown>[] = Array.isArray(payload?.recipients)
      ? payload.recipients
      : [];

    if (!eventId || requested.length === 0) {
      return jsonResponse({ error: 'Event and at least one recipient are required.' }, 400);
    }

    const { data: event, error: eventError } = await adminClient
      .from('events')
      .select(
        'id, title, description, start_date, end_date, location, event_page_url, registration_url'
      )
      .eq('id', eventId)
      .maybeSingle();

    if (eventError || !event) {
      return jsonResponse({ error: eventError?.message || 'Event not found.' }, 404);
    }

    const { data: directory, error: directoryError } = await adminClient
      .from('domain_members')
      .select('full_name, email');

    if (directoryError) {
      return jsonResponse({ error: directoryError.message }, 500);
    }

    const { data: staff, error: staffError } = await adminClient
      .from('profiles')
      .select('full_name, email')
      .eq('is_active', true);

    if (staffError) {
      return jsonResponse({ error: staffError.message }, 500);
    }

    const nameByEmail = new Map<string, string>(
      [...(staff ?? []), ...(directory ?? [])].map((m) => [String(m.email).trim().toLowerCase(), String(m.full_name)])
    );
    const seenEmails = new Set<string>();
    const recipients = requested.filter((r) => {
      const email = String(r?.email ?? '').trim().toLowerCase();
      if (!nameByEmail.has(email) || seenEmails.has(email)) return false;
      seenEmails.add(email);
      return true;
    });

    if (recipients.length === 0) {
      return jsonResponse({ error: 'No recipients found in the team directory.' }, 400);
    }

    // 4. Check Microsoft Graph secrets
    const msTenantId = Deno.env.get('MS_TENANT_ID')?.trim();
    const msClientId = Deno.env.get('MS_CLIENT_ID')?.trim();
    const msClientSecret = Deno.env.get('MS_CLIENT_SECRET')?.trim();
    const mailFrom = Deno.env.get('MAIL_FROM')?.trim();
    const graphConfigured = Boolean(msTenantId && msClientId && msClientSecret && mailFrom);

    let graphAccessToken: string | null = null;
    let graphInitError: string | null = null;

    if (graphConfigured) {
      try {
        graphAccessToken = await getMicrosoftGraphToken(
          msTenantId!,
          msClientId!,
          msClientSecret!
        );
      } catch (err) {
        graphInitError = err instanceof Error ? err.message : 'Failed to authenticate with Microsoft Graph.';
      }
    }

    const startDay = formatDate(event.start_date);
    const endDay = formatDate(event.end_date);
    const dateRange = startDay === endDay ? startDay : `${startDay} to ${endDay}`;
    const startTime = formatTime(event.start_date);
    const rowsToInsert: Record<string, unknown>[] = [];
    let sentCount = 0;
    let simulatedCount = 0;
    let failedCount = 0;

    for (const r of recipients) {
      const recipientEmail = String(r.email || '').trim().toLowerCase();
      const recipientName = nameByEmail.get(recipientEmail)!;
      const domainName = r.domain_name ? String(r.domain_name).trim().slice(0, 120) : null;
      const duty = r.duty ? String(r.duty).trim().slice(0, 500) : null;

      const subject = duty
        ? `[ASPIRE Duty Assigned] ${event.title}`
        : `[ASPIRE Event] ${event.title}`;

      let message = duty
        ? `You have been assigned the responsibility "${duty}" for "${event.title}" on ${dateRange}${startTime ? ` at ${startTime}` : ''}${event.location ? ` (${event.location})` : ''}.`
        : `You have been included in "${event.title}" on ${dateRange}${startTime ? ` at ${startTime}` : ''}${event.location ? ` (${event.location})` : ''}.`;

      let status: 'SENT' | 'SIMULATED_SENT' | 'FAILED' = 'SIMULATED_SENT';

      if (graphConfigured) {
        if (graphAccessToken) {
          try {
            const htmlContent = buildEmailHtml({
              recipientName,
              domainName,
              duty,
              eventTitle: event.title,
              dateRange,
              startTime,
              location: event.location || null,
              description: event.description || null,
              eventPageUrl: event.event_page_url || null,
              registrationUrl: event.registration_url || null,
              senderName: callerProfile.full_name || 'ASPIRE Team',
            });

            await sendViaMicrosoftGraph({
              accessToken: graphAccessToken,
              mailFrom: mailFrom!,
              toEmail: recipientEmail,
              toName: recipientName,
              subject,
              htmlContent,
            });
            status = 'SENT';
            sentCount++;
          } catch (sendErr) {
            status = 'FAILED';
            failedCount++;
            const errMsg = sendErr instanceof Error ? sendErr.message : 'Send error';
            message = `${message} [Delivery Error: ${errMsg}]`;
          }
        } else {
          status = 'FAILED';
          failedCount++;
          message = `${message} [Auth Error: ${graphInitError}]`;
        }
      } else {
        simulatedCount++;
      }

      rowsToInsert.push({
        event_id: event.id,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        domain_name: domainName,
        duty,
        subject,
        message,
        status,
        is_read: false,
        sent_by: caller.id,
      });
    }

    if (rowsToInsert.length > 0) {
      const { error: insertError } = await adminClient
        .from('event_notifications')
        .insert(rowsToInsert);

      if (insertError) {
        return jsonResponse({ error: `Emails processed but DB log failed: ${insertError.message}` }, 500);
      }
    }

    return jsonResponse({
      mode: graphConfigured ? 'GRAPH_SENT' : 'SIMULATED',
      count: rowsToInsert.length,
      sent: sentCount,
      simulated: simulatedCount,
      failed: failedCount,
      graph_error: graphInitError,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500
    );
  }
});
