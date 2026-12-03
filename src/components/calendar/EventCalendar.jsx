import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  WEEKDAY_LABELS,
  buildMonthGrid,
  formatMonthYear,
  getEventDateKeys,
  getTodayDateKey,
} from '../../utils/dateUtils';

export default function EventCalendar({
  year,
  month,
  events = [],
  selectedDateKey = null,
  highlightedDateKeys = null,
  onPrevMonth,
  onNextMonth,
  onGoToToday,
  onSelectDate,
}) {
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const todayKey = useMemo(() => getTodayDateKey(), []);

  // Count how many events fall on each dateKey ('YYYY-MM-DD')
  const eventCountByDate = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      const keys = getEventDateKeys(ev);
      for (const k of keys) {
        map.set(k, (map.get(k) || 0) + 1);
      }
    }
    return map;
  }, [events]);

  return (
    <section
      aria-label="Event Calendar"
      className="institutional-card p-5 sm:p-7 flex flex-col justify-between"
    >
      <div>
        {/* Card Header */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b85478]">
              Event Calendar
            </p>
            <h2 className="mt-1 text-xl sm:text-[23px] font-extrabold tracking-tight text-[#1b2e4b]">
              {formatMonthYear(year, month)}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {onGoToToday && (
              <button
                type="button"
                onClick={onGoToToday}
                className="rounded-xl border border-[#e5e9f0] bg-[#f8f9fc] px-2.5 py-2 text-[11px] font-bold text-[#1b2e4b] transition-colors hover:border-[#cfd7e3] hover:bg-white cursor-pointer"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Previous month"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5e9f0] bg-white text-[#475569] transition-all hover:border-[#cfd7e3] hover:bg-[#f8f9fc] hover:text-[#1b2e4b] active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Next month"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5e9f0] bg-white text-[#475569] transition-all hover:border-[#cfd7e3] hover:bg-[#f8f9fc] hover:text-[#1b2e4b] active:scale-95 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers (Monday to Sunday) */}
        <div className="grid grid-cols-7 border-b border-[#eef1f6] pb-3 mb-3">
          {WEEKDAY_LABELS.map((day) => (
            <div
              key={day}
              className="text-center text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-y-2 gap-x-1">
          {cells.map((cell) => {
            const eventCount = eventCountByDate.get(cell.dateKey) || 0;
            const hasEvent = eventCount > 0;
            const isSelected = selectedDateKey === cell.dateKey;
            const isHighlightedRange = highlightedDateKeys?.has(cell.dateKey);
            const isToday = cell.dateKey === todayKey;

            let cellClasses =
              'relative mx-auto flex h-11 sm:h-12 w-full max-w-[52px] flex-col items-center justify-center rounded-xl text-[13.5px] transition-all duration-150 cursor-pointer select-none ';

            if (isSelected) {
              cellClasses += 'bg-[#1b2e4b] text-white font-bold shadow-sm scale-[1.03]';
            } else if (hasEvent && cell.isCurrentMonth) {
              cellClasses +=
                'bg-[#fce7f0] text-[#b85478] font-bold hover:bg-[#f8d4e4]';
            } else if (hasEvent && !cell.isCurrentMonth) {
              cellClasses +=
                'bg-[#fce7f0]/45 text-[#b85478]/60 font-semibold hover:bg-[#fce7f0]/75';
            } else if (!cell.isCurrentMonth) {
              cellClasses += 'text-[#c5cdd9] hover:bg-[#f6f7fb]';
            } else {
              cellClasses += 'text-[#2c3a4f] font-medium hover:bg-[#f3f5fa]';
            }

            if (isHighlightedRange && !isSelected) {
              cellClasses += ' ring-2 ring-[#b85478] ring-offset-1';
            } else if (isToday && !isSelected) {
              cellClasses += ' ring-1.5 ring-[#1b2e4b]/45 font-bold';
            }

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => onSelectDate(cell.dateKey)}
                aria-pressed={isSelected}
                aria-label={`${cell.dateKey}${hasEvent ? `, ${eventCount} event${eventCount > 1 ? 's' : ''}` : ''}`}
                className={cellClasses}
              >
                <span className="leading-none tabular-nums">{cell.day}</span>
                {hasEvent && (
                  <span className="mt-1 flex items-center gap-0.5">
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isSelected ? 'bg-[#fce7f0]' : 'bg-[#b85478]'
                      }`}
                    />
                    {eventCount > 1 && (
                      <span
                        className={`h-1 w-1 rounded-full ${
                          isSelected ? 'bg-[#fce7f0]/80' : 'bg-[#b85478]/70'
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] pt-4 text-xs text-[#64748b]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#b85478]" />
            <span className="font-medium">Events</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1b2e4b]" />
            <span className="font-medium">Selected date</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-[#1b2e4b]/60 bg-white" />
            <span className="font-medium">Today</span>
          </div>
        </div>
      </div>
    </section>
  );
}
