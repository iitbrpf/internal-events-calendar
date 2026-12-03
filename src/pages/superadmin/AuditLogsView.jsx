import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, LogIn, RefreshCw, Search, Shield, Users } from 'lucide-react';
import { fetchAuditLogs } from '../../services/eventService';
import { APP_TIMEZONE } from '../../services/supabase';
import { ROLE_LABELS } from '../../utils/permissions';

function formatAuditTimestamp(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

function getActionMeta(action = '') {
  switch (action) {
    case 'USER_LOGIN':
      return { label: 'Panel Login', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'USER_LOGOUT':
      return { label: 'Panel Logout', style: 'bg-slate-100 text-slate-600 border-slate-200' };
    case 'EVENT_CREATED':
      return { label: 'Event Created', style: 'bg-sky-50 text-sky-700 border-sky-200' };
    case 'EVENT_UPDATED':
      return { label: 'Event Edited', style: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'EVENT_CHANGE_REQUESTED':
      return { label: 'Edit Proposed', style: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'EVENT_STATUS_PUBLISHED':
      return { label: 'Event Published', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'EVENT_DELETED':
      return { label: 'Event Deleted', style: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'USER_ROLE_CHANGED':
      return { label: 'Role Changed', style: 'bg-[#fce7f0] text-[#b85478] border-[#f2d0df]' };
    default:
      return {
        label: action.replace(/_/g, ' '),
        style: 'bg-[#f3f5fa] text-[#1b2e4b] border-[#e2e7f0]',
      };
  }
}

function extractSummaryDetail(log) {
  const nv = log.new_values || {};
  const ov = log.old_values || {};

  if (log.entity_type === 'AUTH') {
    return `${nv.email || log.actor?.email || 'Staff account'} (${
      ROLE_LABELS[nv.role] || nv.role || log.actor?.role || ''
    })`;
  }

  if (log.entity_type === 'EVENT') {
    const title = nv.title || ov.title;
    if (title) return title;
    return log.entity_id ? `Event #${log.entity_id.slice(0, 8)}` : 'Event';
  }

  if (log.entity_type === 'PROFILE') {
    const name = nv.full_name || ov.full_name || nv.email || '';
    if (log.action === 'USER_ROLE_CHANGED' && ov.role && nv.role) {
      return `${name}: ${ov.role} → ${nv.role}`;
    }
    return name || 'Staff profile';
  }

  return log.entity_type;
}

const TABS = [
  { id: 'ALL', label: 'All Activity', icon: Shield },
  { id: 'AUTH', label: 'Panel Logins', icon: LogIn },
  { id: 'EVENT', label: 'Event Edits', icon: Calendar },
  { id: 'PROFILE', label: 'User Changes', icon: Users },
];

export default function AuditLogsView() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('ALL');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAuditLogs(200);
      setLogs(data);
    } catch (err) {
      setError(err.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (activeTab !== 'ALL' && log.entity_type !== activeTab) return false;
      if (!q) return true;
      const hay = [
        log.action,
        log.entity_type,
        log.actor?.full_name,
        log.actor?.email,
        log.actor?.role,
        extractSummaryDetail(log),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [logs, activeTab, search]);

  return (
    <div className="institutional-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Security &amp; Activity Logs
          </p>
          <h2 className="mt-1 text-lg font-extrabold text-[#1b2e4b]">
            Audit &amp; Login Logs
          </h2>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Tracks every panel login/logout, event creation/edit/approval, and user change
            automatically in {APP_TIMEZONE}.
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5e9f0] bg-white px-3.5 py-2 text-xs font-bold text-[#1b2e4b] hover:bg-[#f8f9fc] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Tabs + Search */}
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const count =
              t.id === 'ALL'
                ? logs.length
                : logs.filter((l) => l.entity_type === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#1b2e4b] text-white'
                    : 'bg-[#f3f5fa] text-[#5f6c80] hover:bg-[#e7ecf5] hover:text-[#1b2e4b]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a94a6]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, event, action..."
            className="w-full rounded-xl border border-[#dfe4ed] bg-[#fafbfd] py-2 pl-9 pr-3 text-xs text-[#1b2e4b] focus:border-[#1b2e4b] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-xs text-[#64748b]">Loading audit records...</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Shield className="h-8 w-8 text-[#9aa5b6]" />
          <p className="mt-3 text-sm font-semibold text-[#1b2e4b]">No matching log entries</p>
          <p className="mt-1 text-xs text-[#64748b]">
            Logins, event edits, approvals, and user changes will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                <th className="py-3 pr-4">When ({APP_TIMEZONE})</th>
                <th className="py-3 px-4">Who</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 pl-4">Event / Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f6] text-xs">
              {filtered.map((log) => {
                const meta = getActionMeta(log.action);
                return (
                  <tr key={log.id} className="hover:bg-[#fafbfd]">
                    <td className="py-3 pr-4 whitespace-nowrap text-[#475569] tabular-nums">
                      {formatAuditTimestamp(log.created_at)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {log.actor ? (
                        <div>
                          <p className="font-bold text-[#1b2e4b]">{log.actor.full_name}</p>
                          <p className="text-[11px] text-[#64748b]">
                            {ROLE_LABELS[log.actor.role] || log.actor.role}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[#64748b]">System / SQL</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${meta.style}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 pl-4 text-[#334155] font-medium">
                      {extractSummaryDetail(log)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
