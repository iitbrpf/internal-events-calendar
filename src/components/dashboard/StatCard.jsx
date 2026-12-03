import React from 'react';

export default function StatCard({ label, value, hint, icon: Icon, accent = 'navy' }) {
  const accentStyles = {
    navy: 'bg-[#f3f5fa] text-[#1b2e4b] ring-1 ring-[#e2e7f0]',
    pink: 'bg-[#fce7f0] text-[#b85478] ring-1 ring-[#f4d0e0]',
    amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
    emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
    sky: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70',
    rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70',
  };

  return (
    <div className="institutional-card institutional-card-hover p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a94a6] truncate">
          {label}
        </p>
        <p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1b2e4b] tabular-nums">
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-[#64748b]">{hint}</p>}
      </div>
      {Icon && (
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            accentStyles[accent] || accentStyles.navy
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
