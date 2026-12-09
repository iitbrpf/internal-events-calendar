import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import EventCard from './EventCard';
import { formatMonthYear, formatSingleDateLong } from '../../utils/dateUtils';

const PAGE_SIZE = 4;

export default function EventListPanel({
  year,
  month,
  events = [],
  loading = false,
  error = null,
  selectedDateKey = null,
  showAllEvents = false,
  highlightedEventId = null,
  onViewAll,
  onSelectEvent,
  onOpenDetails = null,
  onJumpToNextEvent = null,
  nextEventMonthLabel = null,
  onRetry,
  renderEventActions = null,
}) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
  const [page, setPage] = useState(1);

  const categories = useMemo(() => {
    const set = new Set();
    for (const ev of events) {
      if (ev.category?.trim()) set.add(ev.category.trim().toUpperCase());
    }
    return ['ALL', ...Array.from(set).sort()];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = events.filter((ev) => {
      if (activeCategory !== 'ALL') {
        const cat = (ev.category?.trim() || 'EVENT').toUpperCase();
        if (cat !== activeCategory) return false;
      }
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.description?.toLowerCase().includes(q) ||
        ev.location?.toLowerCase().includes(q) ||
        ev.organizer?.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      const timeA = new Date(a.start_date).getTime();
      const timeB = new Date(b.start_date).getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });
  }, [events, search, activeCategory, sortOrder]);

  // Reset back to page 1 whenever filters, sort order, month, or selected date change
  useEffect(() => {
    setPage(1);
  }, [year, month, selectedDateKey, showAllEvents, search, activeCategory, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedEvents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredEvents.slice(start, start + PAGE_SIZE);
  }, [filteredEvents, safePage]);

  const heading = showAllEvents
    ? 'All Upcoming & Published Events'
    : selectedDateKey
      ? `Events on ${formatSingleDateLong(selectedDateKey)}`
      : `Events in ${formatMonthYear(year, month)}`;

  const countLabel = `${filteredEvents.length} ${filteredEvents.length === 1 ? 'EVENT' : 'EVENTS'} FOUND`;

  return (
    <section
      aria-label="What's Happening"
      className="institutional-card p-5 sm:p-7 flex flex-col overflow-hidden"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b85478]">
            What&apos;s Happening
          </p>
          <h2 className="mt-1 text-xl sm:text-[23px] font-extrabold tracking-tight text-[#1b2e4b]">
            {heading}
          </h2>
          <p className="mt-1 text-[13.5px] text-[#6b778c]">
            Explore our latest programmes, workshops, and institutional gatherings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!loading && events.length > 1 && (
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              title={sortOrder === 'asc' ? 'Sorted oldest to newest — click for newest first' : 'Sorted newest to oldest — click for oldest first'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e7f0] bg-white px-3 py-2 text-xs font-bold text-[#1b2e4b] transition-all hover:border-[#1b2e4b] hover:bg-[#f8f9fc] cursor-pointer"
            >
              {sortOrder === 'asc' ? (
                <ArrowUpNarrowWide className="h-3.5 w-3.5 text-[#b85478]" />
              ) : (
                <ArrowDownWideNarrow className="h-3.5 w-3.5 text-[#b85478]" />
              )}
              <span>{sortOrder === 'asc' ? 'Date: Asc' : 'Date: Desc'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 rounded-xl border border-[#eddbe3] bg-[#fdf5f8] px-3.5 py-2 text-xs font-bold text-[#b85478] transition-all hover:border-[#dfb8c9] hover:bg-[#fce7f0] cursor-pointer"
          >
            <span>{selectedDateKey ? 'Clear date' : showAllEvents ? 'This month' : 'View all'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Search & Category Filter Pills */}
      {!loading && events.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a94a6]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by title, venue, organizer..."
              className="w-full rounded-xl border border-[#e5e9f0] bg-[#f8f9fc] py-2 pl-9 pr-8 text-xs text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:bg-white focus:outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a94a6] hover:text-[#1b2e4b] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {categories.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${activeCategory === cat
                    ? 'bg-[#1b2e4b] text-white'
                    : 'bg-[#f3f5fa] text-[#5f6c80] hover:bg-[#e7ecf5] hover:text-[#1b2e4b]'
                    }`}
                >
                  {cat === 'ALL' ? 'All' : cat}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Count Bar */}
      <div className="mt-5 flex items-center justify-between border-b border-[#eef1f6] pb-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a94a6] tabular-nums">
          {loading ? 'LOADING EVENTS...' : countLabel}
        </span>
        {events.length > 0 && (
          <span className="hidden sm:inline text-[11px] text-[#9aa5b6]">
            Tip: Click any event to highlight its dates
          </span>
        )}
      </div>

      {/* Content Area */}
      <div className="mt-1 flex-1">
        {loading ? (
          <div className="divide-y divide-[#eef1f6]">
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex gap-4 py-5 animate-pulse">
                <div className="h-[74px] w-[74px] shrink-0 rounded-2xl bg-[#eef1f6]" />
                <div className="flex-1 space-y-2.5 pt-1">
                  <div className="h-3 w-24 rounded bg-[#eef1f6]" />
                  <div className="h-4 w-3/4 rounded bg-[#e5e9f0]" />
                  <div className="h-3 w-full rounded bg-[#eef1f6]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-bold text-[#b91c1c]">
              Unable to load events from Supabase
            </p>
            <p className="mt-1 max-w-sm text-xs text-[#64748b]">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#e5e9f0] bg-white px-4 py-2 text-xs font-bold text-[#1b2e4b] hover:bg-[#f8f9fc] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f3f5fa] text-[#8a94a6]">
              <CalendarDays className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base font-bold text-[#1b2e4b]">
              No events found
            </h3>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#64748b]">
              {search || activeCategory !== 'ALL'
                ? 'No events match your current search or category filter.'
                : selectedDateKey
                  ? `There are no published events on ${formatSingleDateLong(selectedDateKey)}.`
                  : `There are no published events scheduled for ${formatMonthYear(year, month)}.`}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {(search || activeCategory !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setActiveCategory('ALL');
                  }}
                  className="rounded-xl border border-[#dfe4ed] bg-white px-3.5 py-2 text-xs font-bold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
                >
                  Clear search
                </button>
              )}
              {!selectedDateKey && !showAllEvents && onJumpToNextEvent && nextEventMonthLabel && (
                <button
                  type="button"
                  onClick={onJumpToNextEvent}
                  className="rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-bold text-white hover:bg-[#2c4368] cursor-pointer"
                >
                  Jump to {nextEventMonthLabel} →
                </button>
              )}
              {(selectedDateKey || !showAllEvents) && (
                <button
                  type="button"
                  onClick={onViewAll}
                  className="rounded-xl border border-[#eddbe3] bg-[#fdf5f8] px-3.5 py-2 text-xs font-bold text-[#b85478] hover:bg-[#fce7f0] cursor-pointer"
                >
                  {selectedDateKey ? 'Show entire month' : 'View all published events'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#eef1f6]">
              {paginatedEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  isHighlighted={highlightedEventId === event.id}
                  onSelectEvent={onSelectEvent}
                  onOpenDetails={onOpenDetails}
                  extraActions={renderEventActions ? renderEventActions(event) : null}
                />
              ))}
            </div>

            {/* Clean Pagination Bar — keeps calendar & list balanced with zero long scrolling */}
            {totalPages > 1 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] pt-4">
                <p className="text-xs font-medium text-[#64748b] tabular-nums">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredEvents.length)} of{' '}
                  {filteredEvents.length}
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dfe4ed] bg-white px-2.5 text-xs font-bold text-[#1b2e4b] hover:bg-[#f3f5fa] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>

                  <span className="px-2 text-xs font-bold text-[#1b2e4b] tabular-nums">
                    {safePage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dfe4ed] bg-white px-2.5 text-xs font-bold text-[#1b2e4b] hover:bg-[#f3f5fa] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

