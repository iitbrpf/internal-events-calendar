import React, { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, CalendarDays, Search } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { EVENT_STATUSES } from '../../utils/permissions';
import { formatFullDateRange, formatTimeInTimeZone } from '../../utils/dateUtils';
import { APP_TIMEZONE } from '../../services/supabase';

function formatEditedAt(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function EventsTableView({
  title,
  subtitle,
  events = [],
  loading = false,
  error = null,
  defaultStatusFilter = 'ALL',
  lockStatusFilter = false,
  headerAction = null,
  renderRowActions = null,
  renderBulkActions = null,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(defaultStatusFilter);
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = events.filter((ev) => {
      if (statusFilter !== 'ALL' && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.location?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.organizer?.toLowerCase().includes(q) ||
        ev.creator?.full_name?.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      const timeA = new Date(a.start_date).getTime();
      const timeB = new Date(b.start_date).getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });
  }, [events, search, statusFilter, sortOrder]);

  const selectable = Boolean(renderBulkActions);
  const selectedEvents = useMemo(
    () => filtered.filter((ev) => selectedIds.has(ev.id)),
    [filtered, selectedIds]
  );
  const allFilteredSelected =
    filtered.length > 0 && filtered.every((ev) => selectedIds.has(ev.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((ev) => ev.id)));
    }
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  return (
    <div className="institutional-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-bold text-[#1b2e4b]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-[#64748b]">{subtitle}</p>}
        </div>
        {headerAction}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, location, category, organizer..."
            className="w-full rounded-xl border border-[#dfe4ed] bg-white py-2 pl-9 pr-3 text-xs text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            title={sortOrder === 'asc' ? 'Sorted oldest to newest — click for newest first' : 'Sorted newest to oldest — click for oldest first'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs font-semibold text-[#1b2e4b] hover:border-[#1b2e4b] hover:bg-[#f8f9fc] transition-colors cursor-pointer"
          >
            {sortOrder === 'asc' ? (
              <ArrowUpNarrowWide className="h-3.5 w-3.5 text-[#b85478]" />
            ) : (
              <ArrowDownWideNarrow className="h-3.5 w-3.5 text-[#b85478]" />
            )}
            <span>{sortOrder === 'asc' ? 'Date: Asc' : 'Date: Desc'}</span>
          </button>

          {!lockStatusFilter && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs font-semibold text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              {Object.values(EVENT_STATUSES).map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ')}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {selectable && selectedEvents.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5d5de] bg-[#fdf5f8] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-bold text-[#1b2e4b]">
              {selectedEvents.length} selected
            </span>
            <button
              type="button"
              onClick={clearSelection}
              className="text-[11px] font-semibold text-[#64748b] hover:text-[#1b2e4b] underline cursor-pointer"
            >
              Clear selection
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderBulkActions(selectedEvents, clearSelection)}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-[#64748b]">Loading events...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <CalendarDays className="h-8 w-8 text-[#9aa5b6]" />
          <p className="mt-3 text-sm font-semibold text-[#1b2e4b]">No matching events</p>
          <p className="mt-1 text-xs text-[#64748b]">
            Try adjusting your search query or status filter.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile & Small Screen Stacked Cards — ZERO horizontal right-scrolling */}
          <div className="space-y-3 md:hidden">
            {selectable && (
              <label className="flex items-center gap-2 rounded-xl border border-[#eef1f6] bg-[#f8f9fc] px-3 py-2 text-xs font-bold text-[#1b2e4b]">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 rounded border-[#cbd5e1] accent-[#1b2e4b]"
                />
                <span>Select all ({filtered.length})</span>
              </label>
            )}
            {filtered.map((ev) => {
              const latestComment = ev.approvals?.length
                ? [...ev.approvals].sort(
                    (a, b) => new Date(b.created_at) - new Date(a.created_at)
                  )[0]
                : null;
              const isChecked = selectedIds.has(ev.id);
              return (
                <div
                  key={ev.id}
                  className={`rounded-2xl border p-4 space-y-2.5 text-xs ${
                    isChecked
                      ? 'border-[#e5b8c9] bg-[#fdf5f8]/60'
                      : 'border-[#e9edf4] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {selectable && (
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRow(ev.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#cbd5e1] accent-[#1b2e4b]"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#1b2e4b] break-words">{ev.title}</p>
                        <p className="text-[11px] text-[#8a94a6]">
                          {ev.category || 'EVENT'}
                          {ev.location ? ` • ${ev.location}` : ''}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={ev.status} />
                  </div>

                  <div className="text-[#475569]">
                    <p className="font-medium">
                      {formatFullDateRange(ev)} • {formatTimeInTimeZone(ev.start_date)}
                    </p>
                    {ev.editor?.full_name ? (
                      <p className="text-[11px] text-[#8a94a6] mt-0.5">
                        Last edited by <strong>{ev.editor.full_name}</strong> ({formatEditedAt(ev.updated_at)})
                      </p>
                    ) : ev.creator?.full_name ? (
                      <p className="text-[11px] text-[#8a94a6] mt-0.5">
                        Created by {ev.creator.full_name}
                      </p>
                    ) : null}
                  </div>

                  {ev.status === 'REJECTED' && latestComment?.comments && (
                    <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                      Comment: {latestComment.comments}
                    </p>
                  )}

                  {renderRowActions && (
                    <div className="flex flex-wrap justify-end gap-1.5 border-t border-[#eef1f6] pt-2.5">
                      {renderRowActions(ev)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                  {selectable && (
                    <th className="py-3 pr-3 w-8">
                      <input
                        type="checkbox"
                        aria-label="Select all events"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-[#cbd5e1] accent-[#1b2e4b] cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 px-4">Dates (IST)</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Edited By</th>
                  {renderRowActions && <th className="py-3 pl-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6] text-xs">
                {filtered.map((ev) => {
                  const latestComment = ev.approvals?.length
                    ? [...ev.approvals].sort(
                        (a, b) => new Date(b.created_at) - new Date(a.created_at)
                      )[0]
                    : null;
                  const isChecked = selectedIds.has(ev.id);

                  return (
                    <tr
                      key={ev.id}
                      className={isChecked ? 'bg-[#fdf5f8]/60' : 'hover:bg-[#fafbfd]'}
                    >
                      {selectable && (
                        <td className="py-3.5 pr-3 align-top">
                          <input
                            type="checkbox"
                            aria-label={`Select ${ev.title}`}
                            checked={isChecked}
                            onChange={() => toggleRow(ev.id)}
                            className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] accent-[#1b2e4b] cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3.5 pr-4 max-w-xs">
                        <p className="font-bold text-[#1b2e4b]">{ev.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#8a94a6]">
                          {ev.category || 'EVENT'}
                          {ev.organizer ? ` • ${ev.organizer}` : ''}
                        </p>
                        {ev.status === 'REJECTED' && latestComment?.comments && (
                          <p className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-rose-700">
                            Comment: {latestComment.comments}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[#334155]">
                        <p className="font-medium">{formatFullDateRange(ev)}</p>
                        <p className="text-[11px] text-[#8a94a6]">
                          {formatTimeInTimeZone(ev.start_date)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#475569]">{ev.location || '—'}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={ev.status} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[#475569]">
                        <p className="font-semibold text-[#1b2e4b]">
                          {ev.editor?.full_name || ev.creator?.full_name || '—'}
                        </p>
                        {ev.updated_at && (
                          <p className="text-[10.5px] text-[#8a94a6]">
                            {formatEditedAt(ev.updated_at)}
                          </p>
                        )}
                      </td>
                      {renderRowActions && (
                        <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                          {renderRowActions(ev)}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
