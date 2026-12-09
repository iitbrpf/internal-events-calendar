import React, { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Download,
  MapPin,
  Share2,
  X,
} from 'lucide-react';
import { formatFullDateRange, formatTimeInTimeZone } from '../../utils/dateUtils';
import {
  buildOutlookCalendarUrl,
  downloadIcsFile,
  getEventDurationDays,
  getRelativeEventLabel,
} from '../../utils/calendarExport';
import { APP_TIMEZONE } from '../../services/supabase';

function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /^https?:\/\//i.test(url.trim());
}

export default function EventDetailModal({ event, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!event) return null;

  const safeBanner = isSafeHttpUrl(event.banner_url) ? event.banner_url.trim() : null;
  const safeEventPage = isSafeHttpUrl(event.event_page_url) ? event.event_page_url.trim() : null;
  const safeReg = isSafeHttpUrl(event.registration_url) ? event.registration_url.trim() : null;
  const durationDays = getEventDurationDays(event);
  const relativeLabel = getRelativeEventLabel(event);
  const fullDateRange = formatFullDateRange(event);
  const startTime = formatTimeInTimeZone(event.start_date);
  const endTime = formatTimeInTimeZone(event.end_date);

  const handleCopyShare = async () => {
    const text = [
      event.title,
      `Date: ${fullDateRange} (${startTime} – ${endTime} ${APP_TIMEZONE})`,
      event.location ? `Venue: ${event.location}` : '',
      safeEventPage ? `Details: ${safeEventPage}` : '',
      safeReg ? `Register: ${safeReg}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2e4b]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      onClick={onClose}
    >
      <div
        className="institutional-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto overflow-x-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Visual Header */}
        {safeBanner ? (
          <div className="relative h-52 sm:h-60 w-full bg-[#1b2e4b]">
            <img
              src={safeBanner}
              alt={`${event.title} banner`}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1b2e4b]/75 via-[#1b2e4b]/20 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/90 text-[#1b2e4b] shadow-sm hover:bg-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="navy-grid-surface relative px-6 py-5 sm:px-8 flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-white/15 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#fce7f0]">
                {event.category?.trim() || 'EVENT'}
              </span>
              {durationDays > 1 && (
                <span className="rounded-md bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold text-white">
                  {durationDays}-Day Event
                </span>
              )}
              {relativeLabel && (
                <span className="rounded-md bg-[#b85478] px-2.5 py-1 text-[10.5px] font-bold text-white">
                  {relativeLabel}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-6 sm:p-8">
          {safeBanner && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#fce7f0] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
                {event.category?.trim() || 'EVENT'}
              </span>
              {durationDays > 1 && (
                <span className="rounded-md bg-[#f3f5fa] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1b2e4b]">
                  {durationDays}-Day Event
                </span>
              )}
              {relativeLabel && (
                <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                  {relativeLabel}
                </span>
              )}
            </div>
          )}

          <h2 className="text-2xl sm:text-[26px] font-extrabold tracking-tight leading-snug text-[#1b2e4b]">
            {event.title}
          </h2>

          {/* Key Metadata Grid */}
          <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#e7ebf2] bg-[#f8f9fc] p-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#e5e9f0] text-[#b85478]">
                <Calendar className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-[#1b2e4b]">Date</p>
                <p className="mt-0.5 text-[#475569]">{fullDateRange}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#e5e9f0] text-[#b85478]">
                <Clock className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-[#1b2e4b]">Time ({APP_TIMEZONE})</p>
                <p className="mt-0.5 text-[#475569]">
                  {startTime}
                  {endTime ? ` – ${endTime}` : ''}
                </p>
              </div>
            </div>

            {event.location && (
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#e5e9f0] text-[#b85478]">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="text-xs">
                  <p className="font-bold text-[#1b2e4b]">Venue</p>
                  <p className="mt-0.5 text-[#475569]">{event.location}</p>
                </div>
              </div>
            )}

            {event.organizer && (
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#e5e9f0] text-[#b85478]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="text-xs">
                  <p className="font-bold text-[#1b2e4b]">Organizer</p>
                  <p className="mt-0.5 text-[#475569]">{event.organizer}</p>
                </div>
              </div>
            )}
          </div>

          {/* Full Description */}
          {event.description && (
            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a94a6]">
                About This Event
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#475569]">
                {event.description}
              </p>
            </div>
          )}

          {/* Included People, Teams & Duties */}
          {Array.isArray(event.notifications) && event.notifications.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a94a6]">
                Included People, Teams &amp; Duties
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from(
                  new Map(
                    event.notifications.map((n) => [
                      `${n.recipient_name}|${n.domain_name || ''}|${n.duty || ''}`,
                      n,
                    ])
                  ).values()
                ).map((person) => (
                  <span
                    key={person.id}
                    className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e5e9f0] bg-[#f8f9fc] px-3 py-1.5 text-xs font-semibold text-[#1b2e4b]"
                  >
                    <span>{person.recipient_name}</span>
                    {person.domain_name && (
                      <span className="rounded bg-[#fce7f0] px-1.5 py-0.5 text-[10px] font-bold text-[#b85478]">
                        {person.domain_name}
                      </span>
                    )}
                    {person.duty && (
                      <span className="rounded bg-white border border-[#e5e9f0] px-2 py-0.5 text-[10.5px] font-medium text-[#475569]">
                        Duty: {person.duty}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Add to Outlook Calendar & Share Strip */}
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#eef1f6] pt-5">
            <a
              href={buildOutlookCalendarUrl(event)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-xs font-bold text-[#1b2e4b] hover:bg-[#f3f5fa] transition-colors"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[#b85478]" />
              <span>Add to Outlook Calendar</span>
            </a>

            <button
              type="button"
              onClick={() => downloadIcsFile(event)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-xs font-bold text-[#1b2e4b] hover:bg-[#f3f5fa] transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#b85478]" />
              <span>Download .ics</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-xs font-bold text-[#475569] hover:bg-[#f3f5fa] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Copy Details</span>
                </>
              )}
            </button>
          </div>

          {/* Primary CTAs */}
          {(safeReg || safeEventPage) && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {safeReg && (
                <a
                  href={safeReg}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#b85478] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#9c4263] transition-colors"
                >
                  <span>Register Now</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              {safeEventPage && (
                <a
                  href={safeEventPage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#2c4368] transition-colors"
                >
                  <span>Explore Event Page</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
