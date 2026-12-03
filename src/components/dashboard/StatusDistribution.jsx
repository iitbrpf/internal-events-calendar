import React from 'react';
import { EVENT_STATUSES, STATUS_META } from '../../utils/permissions';

export default function StatusDistribution({ events = [] }) {
  const total = events.length || 1;
  const statuses = Object.values(EVENT_STATUSES);

  return (
    <div className="institutional-card p-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
        Distribution
      </p>
      <h2 className="mt-1 text-base font-bold text-[#1b2e4b]">
        Events by Status
      </h2>

      <div className="mt-5 space-y-3.5">
        {statuses.map((status) => {
          const count = events.filter((e) => e.status === status).length;
          const pct = Math.round((count / total) * 100);
          const meta = STATUS_META[status];
          return (
            <div key={status}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-[#334155]">{meta.label}</span>
                <span className="text-[#64748b] font-medium">
                  {count} ({events.length ? pct : 0}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#eef1f6]">
                <div
                  className={`h-full rounded-full ${meta.dot}`}
                  style={{ width: `${events.length ? pct : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
