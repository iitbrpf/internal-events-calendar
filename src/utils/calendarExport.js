import { getDateKeyInTimeZone, getTodayDateKey } from './dateUtils';

function toUtcCompact(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Generate a 1-click "Add to Outlook Calendar" (Microsoft 365 / Office) URL.
 */
export function buildOutlookCalendarUrl(event) {
  const start = new Date(event.start_date);
  const end = new Date(event.end_date || event.start_date);
  const startIso = Number.isNaN(start.getTime()) ? '' : start.toISOString();
  const endIso = Number.isNaN(end.getTime()) ? startIso : end.toISOString();

  const body = [
    event.description || '',
    event.event_page_url ? `\nEvent Page: ${event.event_page_url}` : '',
    event.registration_url ? `\nRegister: ${event.registration_url}` : '',
  ]
    .join('')
    .trim();

  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title || 'ASPIRE Event',
    startdt: startIso,
    enddt: endIso,
    body,
    location: event.location || '',
  });
  return `https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`;
}

/**
 * Download a standards-compliant .ics file (works with Outlook & Apple Calendar).
 */
export function downloadIcsFile(event) {
  const escapeIcs = (str = '') =>
    String(str)
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ASPIRE//Institutional Event Calendar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@aspire-events`,
    `DTSTAMP:${toUtcCompact(new Date().toISOString())}`,
    `DTSTART:${toUtcCompact(event.start_date)}`,
    `DTEND:${toUtcCompact(event.end_date || event.start_date)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    event.description ? `DESCRIPTION:${escapeIcs(event.description)}` : '',
    event.location ? `LOCATION:${escapeIcs(event.location)}` : '',
    event.event_page_url ? `URL:${event.event_page_url}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (event.title || 'aspire-event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
  link.href = url;
  link.download = `${safeName || 'event'}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Return a crisp relative badge label for upcoming/live events, e.g. "Happening Now", "Today", "In 4 days".
 */
export function getRelativeEventLabel(event) {
  const today = getTodayDateKey();
  const startKey = getDateKeyInTimeZone(event.start_date);
  const endKey = getDateKeyInTimeZone(event.end_date);
  if (!startKey || !endKey) return null;

  if (today >= startKey && today <= endKey) {
    return startKey === endKey ? 'Today' : 'Happening Now';
  }
  if (today > endKey) return null;

  const t = new Date(`${today}T00:00:00Z`).getTime();
  const s = new Date(`${startKey}T00:00:00Z`).getTime();
  const diffDays = Math.round((s - t) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1 && diffDays <= 30) return `In ${diffDays} days`;
  return null;
}

/**
 * Return duration in days (1 for single-day, >1 for multi-day).
 */
export function getEventDurationDays(event) {
  const startKey = getDateKeyInTimeZone(event.start_date);
  const endKey = getDateKeyInTimeZone(event.end_date);
  if (!startKey || !endKey) return 1;
  const s = new Date(`${startKey}T00:00:00Z`).getTime();
  const e = new Date(`${endKey}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1);
}
