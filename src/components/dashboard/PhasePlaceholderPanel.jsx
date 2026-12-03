import React from 'react';
import { Wrench } from 'lucide-react';

export default function PhasePlaceholderPanel({ title, phase, description }) {
  return (
    <div className="institutional-card p-8 text-center max-w-xl mx-auto">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fce7f0] text-[#b85478]">
        <Wrench className="h-5 w-5" />
      </div>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
        {phase}
      </p>
      <h2 className="mt-1 text-lg font-bold text-[#1b2e4b]">{title}</h2>
      <p className="mt-2 text-xs leading-relaxed text-[#64748b]">{description}</p>
    </div>
  );
}
