import React, { useMemo } from 'react';
import { Bell, Briefcase, Check, Users } from 'lucide-react';
import { resolveNotificationRecipients } from '../../services/domainService';

export default function EventNotifyPicker({
  domains = [],
  selectedDomainIds = [],
  selectedMemberIds = [],
  dutiesByEmail = {},
  onChangeDomains,
  onChangeMembers,
  onChangeDuties,
}) {
  const recipients = useMemo(
    () =>
      resolveNotificationRecipients({
        domains,
        selectedDomainIds,
        selectedMemberIds,
      }),
    [domains, selectedDomainIds, selectedMemberIds]
  );

  const toggleDomain = (domainId) => {
    if (selectedDomainIds.includes(domainId)) {
      onChangeDomains(selectedDomainIds.filter((id) => id !== domainId));
    } else {
      onChangeDomains([...selectedDomainIds, domainId]);
    }
  };

  const toggleMember = (memberId) => {
    if (selectedMemberIds.includes(memberId)) {
      onChangeMembers(selectedMemberIds.filter((id) => id !== memberId));
    } else {
      onChangeMembers([...selectedMemberIds, memberId]);
    }
  };

  const handleDutyChange = (email, value) => {
    if (!onChangeDuties) return;
    const key = email.toLowerCase();
    onChangeDuties({
      ...dutiesByEmail,
      [key]: value,
    });
  };

  const applyDutyToWholeDomain = (domain, value) => {
    if (!onChangeDuties) return;
    const next = { ...dutiesByEmail };
    for (const m of domain.members || []) {
      next[m.email.toLowerCase()] = value;
    }
    onChangeDuties(next);
  };

  if (domains.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-[#e5e9f0] bg-[#fafbfd] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#b85478]" />
          <div>
            <p className="text-xs font-bold text-[#1b2e4b]">
              Include People / Teams &amp; Assign Duties
            </p>
            <p className="text-[11px] text-[#64748b]">
              Select teams or individuals and assign each person&apos;s job responsibility. They will
              receive a notification with their assigned duty.
            </p>
          </div>
        </div>

        {recipients.length > 0 && (
          <span className="rounded-full bg-[#fce7f0] px-2.5 py-1 text-[11px] font-bold text-[#b85478]">
            {recipients.length} {recipients.length === 1 ? 'person' : 'people'} selected
          </span>
        )}
      </div>

      {/* Whole Team / Domain Quick Pills */}
      <div className="space-y-2.5">
        {domains.map((domain) => {
          const wholeSelected = selectedDomainIds.includes(domain.id);
          const members = domain.members || [];
          if (members.length === 0) return null;

          return (
            <div
              key={domain.id}
              className="rounded-xl border border-[#e7ebf2] bg-white p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleDomain(domain.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    wholeSelected
                      ? 'bg-[#1b2e4b] text-white'
                      : 'bg-[#f3f5fa] text-[#1b2e4b] hover:bg-[#e7ecf5]'
                  }`}
                >
                  {wholeSelected ? (
                    <Check className="h-3.5 w-3.5 text-[#fce7f0]" />
                  ) : (
                    <Users className="h-3.5 w-3.5 text-[#b85478]" />
                  )}
                  <span>
                    {wholeSelected
                      ? `Whole ${domain.name} Team Selected`
                      : `Include Whole ${domain.name} Team`}
                  </span>
                  <span className="opacity-75">({members.length})</span>
                </button>

                {wholeSelected && onChangeDuties && (
                  <input
                    type="text"
                    onChange={(e) => applyDutyToWholeDomain(domain, e.target.value)}
                    placeholder={`Set common duty for all ${domain.name} members...`}
                    className="w-full sm:w-64 rounded-lg border border-[#dfe4ed] bg-[#fafbfd] px-2.5 py-1 text-[11px] text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#b85478] focus:bg-white focus:outline-none"
                  />
                )}
              </div>

              {/* Individual Members */}
              <div className="flex flex-wrap gap-1.5">
                {members.map((m) => {
                  const isIncluded = wholeSelected || selectedMemberIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={wholeSelected}
                      onClick={() => toggleMember(m.id)}
                      title={m.email}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        isIncluded
                          ? 'border-[#b85478]/40 bg-[#fce7f0]/80 text-[#b85478]'
                          : 'border-[#e5e9f0] bg-[#fafbfd] text-[#475569] hover:border-[#cfd7e3]'
                      } ${wholeSelected ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
                    >
                      {isIncluded && <Check className="h-3 w-3" />}
                      <span>{m.full_name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Per-Person Duty Assignment Inputs */}
      {recipients.length > 0 && onChangeDuties && (
        <div className="rounded-xl border border-[#e7ebf2] bg-white p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5">
            <Briefcase className="h-3.5 w-3.5 text-[#b85478]" />
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1b2e4b]">
              Assign Job Responsibilities / Duties
            </p>
          </div>

          <div className="space-y-2">
            {recipients.map((person) => {
              const emailKey = person.email.toLowerCase();
              const dutyValue = dutiesByEmail[emailKey] || '';
              return (
                <div
                  key={emailKey}
                  className="grid grid-cols-1 gap-1.5 sm:grid-cols-12 sm:items-center rounded-lg border border-[#eef1f6] bg-[#fafbfd] px-3 py-2"
                >
                  <div className="sm:col-span-5 min-w-0">
                    <p className="truncate text-xs font-bold text-[#1b2e4b]">
                      {person.full_name}
                    </p>
                    <p className="truncate text-[10.5px] text-[#64748b]">
                      {person.domain_name} • {person.email}
                    </p>
                  </div>
                  <div className="sm:col-span-7">
                    <input
                      type="text"
                      value={dutyValue}
                      onChange={(e) => handleDutyChange(person.email, e.target.value)}
                      placeholder="e.g. Stage & AV setup, Guest registration, Photography..."
                      className="w-full rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-xs text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
