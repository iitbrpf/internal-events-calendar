import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  LayoutDashboard,
  LogIn,
  MapPin,
  Sparkles,
} from 'lucide-react';
import CalendarView from '../../components/calendar/CalendarView';
import EventDetailModal from '../../components/events/EventDetailModal';
import { usePublishedEvents } from '../../hooks/useEvents';
import { useAuth } from '../../hooks/useAuth';
import { getHomePathForProfile } from '../../utils/permissions';
import {
  formatFullDateRange,
  formatTimeInTimeZone,
  getDateKeyInTimeZone,
  getTodayDateKey,
} from '../../utils/dateUtils';
import { buildOutlookCalendarUrl, getRelativeEventLabel } from '../../utils/calendarExport';
import { APP_TIMEZONE } from '../../services/supabase';

export default function PublicCalendarPage() {
  const { events, loading, error, refetch } = usePublishedEvents();
  const { profile } = useAuth();
  const [selectedDetailEvent, setSelectedDetailEvent] = useState(null);
  const dashboardPath = profile?.role ? getHomePathForProfile(profile) : null;

  const { upcomingEvents, nextEvent } = useMemo(() => {
    const today = getTodayDateKey();
    const upcoming = events.filter((ev) => getDateKeyInTimeZone(ev.end_date) >= today);
    return {
      upcomingEvents: upcoming,
      nextEvent: upcoming[0] || null,
    };
  }, [events]);

  const nextRelative = nextEvent ? getRelativeEventLabel(nextEvent) : null;

  return (
    <div className="min-h-screen bg-[#f6f7fb] flex flex-col">
      {/* Sleek Responsive Sticky Institutional Top Bar */}
      <nav className="sticky top-0 z-30 border-b border-[#e7ebf2]/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
          <Link to="/" className="flex items-center shrink-0 group">
            <img
              src="https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/brand-logo/aspire-logo.png"
              alt="ASPIRE Logo"
              className="h-8 sm:h-9 w-auto object-contain transition-transform group-hover:scale-[1.02]"
            />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {dashboardPath ? (
              <>
                <span className="truncate text-xs font-bold text-[#1b2e4b]">
                  Welcome, {profile?.full_name}
                </span>
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#1b2e4b] px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#2c4368] active:scale-[0.98]"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Go to Workspace</span>
                  <span className="sm:hidden">Workspace</span>
                </Link>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#dfe4ed] bg-white px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold text-[#1b2e4b] shadow-2xs transition-all hover:border-[#1b2e4b] hover:bg-[#1b2e4b] hover:text-white active:scale-[0.98]"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0 text-[#b85478]" />
                <span className="hidden sm:inline">Staff Sign In</span>
                <span className="sm:hidden">Sign In</span>
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        {/* Editorial Hero Header */}
        <header className="mb-7 sm:mb-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#fce7f0]/80 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#b85478]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#b85478]" />
              <span>Upcoming Events</span>
            </div>
            <h1 className="mt-3 text-3xl sm:text-[44px] font-extrabold tracking-tight leading-[1.1] text-[#1b2e4b]">
              Events &amp; <span className="text-[#b85478]">Experiences.</span>
            </h1>
            <p className="mt-2.5 max-w-xl text-sm sm:text-[15.5px] leading-relaxed text-[#5f6c80]">
              Discover conferences, workshops and conversations shaping innovation.
            </p>
          </div>


        </header>

        {/* Next Upcoming Event Spotlight Bar */}
        {!loading && nextEvent && (
          <section
            aria-label="Next upcoming event"
            className="mb-7 overflow-hidden rounded-2xl border border-[#e7ebf2] bg-white shadow-xs"
          >
            <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1b2e4b] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    <Sparkles className="h-3 w-3 text-[#fce7f0]" />
                    <span>Next Up</span>
                  </span>
                  {nextRelative && (
                    <span className="rounded-full bg-[#fce7f0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#b85478]">
                      {nextRelative}
                    </span>
                  )}
                  <span className="text-xs font-medium text-[#64748b]">
                    {nextEvent.category?.trim() || 'EVENT'}
                  </span>
                </div>

                <h2 className="mt-1.5 truncate text-base sm:text-lg font-extrabold text-[#1b2e4b]">
                  {nextEvent.title}
                </h2>

                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5f6c80]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Calendar className="h-3.5 w-3.5 text-[#b85478]" />
                    {formatFullDateRange(nextEvent)} • {formatTimeInTimeZone(nextEvent.start_date)}
                  </span>
                  {nextEvent.location && (
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <MapPin className="h-3.5 w-3.5 text-[#b85478]" />
                      {nextEvent.location}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={buildOutlookCalendarUrl(nextEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-[#f8f9fc] px-3.5 py-2 text-xs font-bold text-[#1b2e4b] hover:bg-white transition-colors"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-[#b85478]" />
                  <span>Add to Outlook</span>
                </a>

                <button
                  type="button"
                  onClick={() => setSelectedDetailEvent(nextEvent)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#b85478] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#9c4263] transition-colors cursor-pointer"
                >
                  <span>View Details</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Two-Column Calendar & Event List */}
        <main>
          <CalendarView
            events={events}
            loading={loading}
            error={error}
            onRetry={refetch}
            onOpenDetails={setSelectedDetailEvent}
          />
        </main>
      </div>

      {/* Subtle Institutional Footer */}
      <footer className="mt-auto border-t border-[#e7ebf2] bg-white/60 py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#8a94a6] sm:flex-row sm:px-6 lg:px-8">
          <p>ASPIRE&apos;s Event Calendar • All dates displayed in {APP_TIMEZONE}</p>

        </div>
      </footer>

      {/* Rich Public Event Detail Modal */}
      <EventDetailModal
        event={selectedDetailEvent}
        onClose={() => setSelectedDetailEvent(null)}
      />
    </div>
  );
}
