import React from 'react';
import { Globe, HardDrive, ShieldCheck } from 'lucide-react';
import { APP_TIMEZONE } from '../../services/supabase';

export default function SettingsView() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="institutional-card p-6">
        <div className="flex items-center gap-2.5">
          <Globe className="h-5 w-5 text-[#b85478]" />
          <h2 className="text-base font-bold text-[#1b2e4b]">Organization Timezone</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#64748b]">
          All public calendar dates, multi-day spans, and audit timestamps are normalized to:
        </p>
        <p className="mt-3 inline-block rounded-xl bg-[#f3f5fa] px-3.5 py-2 text-xs font-bold text-[#1b2e4b]">
          {APP_TIMEZONE}
        </p>
      </div>

      <div className="institutional-card p-6">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-5 w-5 text-[#b85478]" />
          <h2 className="text-base font-bold text-[#1b2e4b]">Banner Storage Policy</h2>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs text-[#475569]">
          <li>• Bucket: <code>event-banners</code> (public read for published banners)</li>
          <li>• Max file size: 5 MB</li>
          <li>• Allowed MIME types: JPEG, PNG, WebP</li>
          <li>• Delete restricted strictly to Super Admin</li>
        </ul>
      </div>

      <div className="institutional-card p-6 lg:col-span-2">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#1b2e4b]" />
          <h2 className="text-base font-bold text-[#1b2e4b]">Database Security Enforcement</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#64748b]">
          Row Level Security (RLS) is enabled on all 5 tables (<code>profiles</code>,{' '}
          <code>events</code>, <code>event_approvals</code>, <code>audit_logs</code>,{' '}
          <code>import_jobs</code>). Approval and publishing transitions run exclusively inside{' '}
          <code>SECURITY DEFINER</code> PostgreSQL RPCs so the CEO can approve/reject/publish
          without content-edit privileges.
        </p>
      </div>
    </div>
  );
}
