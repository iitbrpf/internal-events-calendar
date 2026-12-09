import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Building2, ChevronDown, Clock, Info, MapPin, Users } from 'lucide-react';
import {
  formatBadgeDate,
  formatTimeInTimeZone,
} from '../../utils/dateUtils';
import { getEventDurationDays, getRelativeEventLabel } from '../../utils/calendarExport';

function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /^https?:\/\//i.test(url.trim());
}

export default function EventCard({
  event,
  isHighlighted = false,
  onSelectEvent,
  onOpenDetails = null,
  extraActions = null,
  statusBadge = null,
}) {
  const [showIncluded, setShowIncluded] = useState(false);

  const includedPeople = useMemo(() => {
    const raw = event.notifications || [];
    const seen = new Set();
    const list = [];
    for (const item of raw) {
      const key = `${(item.recipient_name || '').toLowerCase()}|${(item.domain_name || '').toLowerCase()}|${(item.duty || '').toLowerCase()}`;
      if (!item.recipient_name || seen.has(key)) continue;
      seen.add(key);
      list.push(item);
    }
    return list;
  }, [event.notifications]);

  const badge = formatBadgeDate(event);
  const startTime = formatTimeInTimeZone(event.start_date);
  const durationDays = getEventDurationDays(event);
  const relativeLabel = getRelativeEventLabel(event);
  const safeEventPageUrl = isSafeHttpUrl(event.event_page_url)
    ? event.event_page_url.trim()
    : null;
  const safeRegUrl = isSafeHttpUrl(event.registration_url)
    ? event.registration_url.trim()
    : null;
  const safeBannerUrl = isSafeHttpUrl(event.banner_url)
    ? event.banner_url.trim()
    : null;

  return (
    <article
      onClick={() => onSelectEvent?.(event)}
      className={`group flex flex-col sm:flex-row gap-3.5 py-3.5 px-3 -mx-3 rounded-2xl transition-all duration-150 min-w-0 ${
        onSelectEvent ? 'cursor-pointer hover:bg-[#f8f9fc]' : ''
      } ${
        isHighlighted
          ? 'bg-[#fdf5f8] ring-1 ring-[#ecc6d6] shadow-xs'
          : ''
      }`}
    >
      {/* Left Date Badge */}
      <div
        className={`flex h-[64px] w-[64px] shrink-0 flex-col items-center justify-center rounded-2xl border transition-colors text-center overflow-hidden ${
          isHighlighted
            ? 'border-[#e8bfd1] bg-[#fce7f0]/70'
            : 'border-[#e9edf4] bg-[#f4f6fa] group-hover:border-[#e6ceda] group-hover:bg-[#fdf5f8]'
        }`}
      >
        <span className="text-[15px] font-extrabold leading-tight tracking-tight text-[#1b2e4b] tabular-nums">
          {badge.primary}
        </span>
        <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#b85478]">
          {badge.month}
        </span>
      </div>

      {/* Right Event Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center rounded-md bg-[#fce7f0]/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#b85478]">
              {event.category?.trim() || 'EVENT'}
            </span>
            {durationDays > 1 && (
              <span className="inline-flex items-center rounded-md bg-[#f3f5fa] px-2 py-0.5 text-[10px] font-bold text-[#1b2e4b]">
                {durationDays} days
              </span>
            )}
            {relativeLabel && (
              <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {relativeLabel}
              </span>
            )}
          </div>
          {statusBadge}
        </div>

        <h3 className="mt-1 text-[15px] sm:text-[16px] font-extrabold leading-snug text-[#1b2e4b] group-hover:text-[#b85478] transition-colors break-words">
          {event.title}
        </h3>

        {event.description && (
          <p className="mt-1 text-[13px] leading-relaxed text-[#5f6c80] line-clamp-1 break-words">
            {event.description}
          </p>
        )}

        {safeBannerUrl && (
          <div className="mt-3 overflow-hidden rounded-xl border border-[#eaedf3] max-w-sm">
            <img
              src={safeBannerUrl}
              alt={`${event.title} banner`}
              loading="lazy"
              className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>
        )}

        {/* Footer Metadata & Action Links */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 text-xs text-[#64748b]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            {startTime && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
                <Clock className="h-3.5 w-3.5 text-[#b85478]" />
                <span>{startTime}</span>
              </span>
            )}
            {event.location && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
                <MapPin className="h-3.5 w-3.5 text-[#b85478]" />
                <span>{event.location}</span>
              </span>
            )}
            {event.organizer && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[#64748b]">
                <Building2 className="h-3.5 w-3.5 text-[#8a94a6]" />
                <span>{event.organizer}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {includedPeople.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowIncluded((v) => !v);
                }}
                aria-expanded={showIncluded}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  showIncluded
                    ? 'border-[#1b2e4b] bg-[#1b2e4b] text-white'
                    : 'border-[#e2e7f0] bg-[#f8f9fc] text-[#1b2e4b] hover:border-[#cfd7e3] hover:bg-white'
                }`}
              >
                <Users className={`h-3.5 w-3.5 ${showIncluded ? 'text-[#fce7f0]' : 'text-[#b85478]'}`} />
                <span>Included ({includedPeople.length})</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showIncluded ? 'rotate-180' : ''}`}
                />
              </button>
            )}
            {onOpenDetails && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDetails(event);
                }}
                aria-label="Event details"
                title="Event details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e7f0] bg-[#f8f9fc] text-[#b85478] hover:border-[#b85478] hover:bg-[#fce7f0]/70 transition-colors cursor-pointer"
              >
                <Info className="h-4 w-4" />
              </button>
            )}
            {safeRegUrl && (
              <a
                href={safeRegUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#fce7f0] px-2.5 py-1.5 text-xs font-bold text-[#b85478] hover:bg-[#f8d4e4] transition-colors"
              >
                <span>Register</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            {safeEventPageUrl && (
              <a
                href={safeEventPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e2e7f0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1b2e4b] hover:border-[#1b2e4b] hover:bg-[#1b2e4b] hover:text-white transition-colors"
              >
                <span>Explore Event</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            {extraActions}
          </div>
        </div>

        {/* Collapsible Included People / Teams Dropdown */}
        {showIncluded && includedPeople.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-3 rounded-xl border border-[#e7ebf2] bg-[#f8f9fc] p-3"
          >
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8a94a6] mb-2">
              Included People, Teams &amp; Duties
            </p>
            <div className="flex flex-wrap gap-1.5">
              {includedPeople.map((person) => (
                <span
                  key={person.id}
                  className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e5e9f0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1b2e4b]"
                >
                  <span>{person.recipient_name}</span>
                  {person.domain_name && (
                    <span className="rounded bg-[#fce7f0] px-1.5 py-0.5 text-[9.5px] font-bold text-[#b85478]">
                      {person.domain_name}
                    </span>
                  )}
                  {person.duty && (
                    <span className="rounded bg-[#f3f5fa] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                      Duty: {person.duty}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
