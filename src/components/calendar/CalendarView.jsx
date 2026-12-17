import React, { useMemo, useState } from 'react';
import EventCalendar from './EventCalendar';
import EventListPanel from '../events/EventListPanel';
import {
  eventOccursOnDate,
  eventOverlapsMonth,
  formatMonthYear,
  getCurrentYearMonth,
  getDateKeyInTimeZone,
  getDatePartsInTimeZone,
  getEventDateKeys,
  getTodayDateKey,
  parseDateKey,
} from '../../utils/dateUtils';

export default function CalendarView({
  events = [],
  loading = false,
  error = null,
  onRetry,
  onOpenDetails = null,
  renderEventActions = null,
}) {
  const initial = useMemo(() => getCurrentYearMonth(), []);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [highlightedEventId, setHighlightedEventId] = useState(null);

  const handlePrevMonth = () => {
    setShowAllEvents(false);
    setSelectedDateKey(null);
    setHighlightedEventId(null);
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setShowAllEvents(false);
    setSelectedDateKey(null);
    setHighlightedEventId(null);
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleGoToToday = () => {
    const now = getCurrentYearMonth();
    setYear(now.year);
    setMonth(now.month);
    setSelectedDateKey(null);
    setShowAllEvents(false);
    setHighlightedEventId(null);
  };

  const handleSelectDate = (dateKey) => {
    setShowAllEvents(false);
    setHighlightedEventId(null);

    const parsed = parseDateKey(dateKey);
    if (parsed.year !== year || parsed.month - 1 !== month) {
      setYear(parsed.year);
      setMonth(parsed.month - 1);
    }

    setSelectedDateKey((prev) => (prev === dateKey ? null : dateKey));
  };

  const handleViewAll = () => {
    setHighlightedEventId(null);
    if (selectedDateKey) {
      setSelectedDateKey(null);
      setShowAllEvents(false);
    } else {
      setShowAllEvents((prev) => !prev);
    }
  };

  const handleSelectEvent = (event) => {
    setHighlightedEventId((prev) => (prev === event.id ? null : event.id));

    // Already visible in this month (e.g. an event that began last month): stay put
    if (eventOverlapsMonth(event, year, month)) return;

    const startParts = getDatePartsInTimeZone(event.start_date);
    if (startParts) {
      setYear(startParts.year);
      setMonth(startParts.month - 1);
    }
  };

  const highlightedDateKeys = useMemo(() => {
    if (!highlightedEventId) return null;
    const ev = events.find((e) => e.id === highlightedEventId);
    if (!ev) return null;
    return new Set(getEventDateKeys(ev));
  }, [events, highlightedEventId]);

  const visibleEvents = useMemo(() => {
    if (showAllEvents) return events;
    if (selectedDateKey) {
      return events.filter((ev) => eventOccursOnDate(ev, selectedDateKey));
    }
    return events.filter((ev) => eventOverlapsMonth(ev, year, month));
  }, [events, showAllEvents, selectedDateKey, year, month]);

  const nextUpcomingEvent = useMemo(() => {
    const today = getTodayDateKey();
    return events.find((ev) => getDateKeyInTimeZone(ev.end_date) >= today) || events[0] || null;
  }, [events]);

  const nextEventMonthInfo = useMemo(() => {
    if (!nextUpcomingEvent) return null;
    const parts = getDatePartsInTimeZone(nextUpcomingEvent.start_date);
    if (!parts) return null;
    if (parts.year === year && parts.month - 1 === month) return null;
    return {
      year: parts.year,
      month: parts.month - 1,
      label: formatMonthYear(parts.year, parts.month - 1),
    };
  }, [nextUpcomingEvent, year, month]);

  const handleJumpToNextEvent = () => {
    if (!nextEventMonthInfo) return;
    setYear(nextEventMonthInfo.year);
    setMonth(nextEventMonthInfo.month);
    setSelectedDateKey(null);
    setShowAllEvents(false);
    setHighlightedEventId(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-5 lg:sticky lg:top-20">
        <EventCalendar
          year={year}
          month={month}
          events={events}
          selectedDateKey={selectedDateKey}
          highlightedDateKeys={highlightedDateKeys}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onGoToToday={handleGoToToday}
          onSelectDate={handleSelectDate}
        />
      </div>

      <div className="lg:col-span-7">
        <EventListPanel
          year={year}
          month={month}
          events={visibleEvents}
          loading={loading}
          error={error}
          selectedDateKey={selectedDateKey}
          showAllEvents={showAllEvents}
          highlightedEventId={highlightedEventId}
          onViewAll={handleViewAll}
          onSelectEvent={handleSelectEvent}
          onOpenDetails={onOpenDetails}
          onJumpToNextEvent={nextEventMonthInfo ? handleJumpToNextEvent : null}
          nextEventMonthLabel={nextEventMonthInfo?.label || null}
          onRetry={onRetry}
          renderEventActions={renderEventActions}
        />
      </div>
    </div>
  );
}


