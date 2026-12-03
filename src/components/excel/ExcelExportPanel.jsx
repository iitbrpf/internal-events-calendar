import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { exportEventsToFile } from '../../services/excelService';
import { EVENT_STATUSES } from '../../utils/permissions';
import { getDateKeyInTimeZone } from '../../utils/dateUtils';
import StatusBadge from '../dashboard/StatusBadge';

export default function ExcelExportPanel({ events = [], title = 'Export Events' }) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== 'ALL' && ev.status !== statusFilter) return false;
      const startKey = getDateKeyInTimeZone(ev.start_date);
      const endKey = getDateKeyInTimeZone(ev.end_date);
      if (fromDate && endKey < fromDate) return false;
      if (toDate && startKey > toDate) return false;
      if (q) {
        const hay = `${ev.title || ''} ${ev.location || ''} ${ev.category || ''} ${ev.organizer || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, statusFilter, fromDate, toDate, search]);

  return (
    <div className="institutional-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Data Export
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#1b2e4b]">{title}</h2>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Filter by status or date range (Asia/Kolkata) and download as Excel (.xlsx) or CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filteredEvents.length === 0}
            onClick={() => exportEventsToFile(filteredEvents, 'xlsx')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c4368] disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            disabled={filteredEvents.length === 0}
            onClick={() => exportEventsToFile(filteredEvents, 'csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfe4ed] bg-white px-4 py-2 text-xs font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] disabled:opacity-50 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#b85478]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs font-semibold text-[#1b2e4b]"
          >
            <option value="ALL">All Statuses</option>
            {Object.values(EVENT_STATUSES).map((st) => (
              <option key={st} value={st}>
                {st.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">Keyword</label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Title, venue, category..."
            className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
          />
        </div>
      </div>

      {/* Preview Count */}
      <div className="mt-5 flex items-center justify-between border-t border-[#eef1f6] pt-4 text-xs">
        <span className="font-semibold text-[#1b2e4b] inline-flex items-center gap-1.5">
          <Download className="h-3.5 w-3.5 text-[#b85478]" />
          <span>
            {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'} ready to
            export
          </span>
        </span>

        {(statusFilter !== 'ALL' || fromDate || toDate || search) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setFromDate('');
              setToDate('');
              setSearch('');
            }}
            className="text-xs font-semibold text-[#b85478] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {filteredEvents.length > 0 && (
        <ul className="mt-3 divide-y divide-[#eef1f6] max-h-64 overflow-y-auto text-xs">
          {filteredEvents.slice(0, 15).map((ev) => (
            <li key={ev.id} className="flex items-center justify-between gap-3 py-2">
              <span className="truncate font-medium text-[#1b2e4b]">{ev.title}</span>
              <StatusBadge status={ev.status} />
            </li>
          ))}
          {filteredEvents.length > 15 && (
            <li className="py-2 text-center text-[11px] text-[#64748b]">
              + {filteredEvents.length - 15} more events included in download
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
