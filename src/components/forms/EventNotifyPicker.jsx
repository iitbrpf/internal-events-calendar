import React, { useMemo, useState } from 'react';
import { Plus, Search, Users, X } from 'lucide-react';
import { resolveNotificationRecipients } from '../../services/domainService';

const MAX_RESULTS = 8;

/** Pick people (or a whole team) and write each person's duty. */
export default function EventNotifyPicker({
  domains = [],
  selectedMemberIds = [],
  dutiesByEmail = {},
  onChangeMembers,
  onChangeDuties,
}) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  const recipients = useMemo(
    () => resolveNotificationRecipients({ domains, selectedMemberIds }),
    [domains, selectedMemberIds]
  );

  const { teams, people } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const chosen = new Set(recipients.map((r) => r.email.toLowerCase()));
    const seen = new Set();
    const matches = [];
    for (const domain of domains) {
      for (const m of domain.members) {
        const key = m.email.toLowerCase();
        if (chosen.has(key) || seen.has(key)) continue;
        const team = m.department || domain.name;
        if (q && !`${m.full_name} ${m.email} ${team}`.toLowerCase().includes(q)) continue;
        seen.add(key);
        matches.push({ ...m, team });
      }
    }
    return {
      people: matches.sort((a, b) => a.full_name.localeCompare(b.full_name)),
      teams: domains.filter(
        (d) =>
          d.members.some((m) => !chosen.has(m.email.toLowerCase())) &&
          (!q || d.name.toLowerCase().includes(q))
      ),
    };
  }, [domains, recipients, search]);

  const add = (ids) => {
    onChangeMembers([...new Set([...selectedMemberIds, ...ids])]);
    setSearch('');
  };

  const remove = (email) => {
    const key = email.toLowerCase();
    // The same person can be listed in more than one team
    const ids = new Set(
      domains.flatMap((d) =>
        d.members.filter((m) => m.email.toLowerCase() === key).map((m) => m.id)
      )
    );
    onChangeMembers(selectedMemberIds.filter((id) => !ids.has(id)));
    const nextDuties = { ...dutiesByEmail };
    delete nextDuties[key];
    onChangeDuties(nextDuties);
  };

  return (
    <div>
      <label htmlFor="duty-search" className="block text-xs font-bold text-[#1b2e4b] mb-1">
        Duties
      </label>

      {recipients.length > 0 && (
        <ul className="mb-2 space-y-2">
          {recipients.map((person) => {
            const key = person.email.toLowerCase();
            return (
              <li
                key={key}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e7ebf2] bg-[#fafbfd] px-3 py-2 sm:flex-nowrap"
              >
                <span
                  title={person.email}
                  className="min-w-0 flex-1 truncate text-sm font-semibold text-[#1b2e4b] sm:w-40 sm:flex-none"
                >
                  {person.full_name}
                </span>
                <button
                  type="button"
                  onClick={() => remove(person.email)}
                  aria-label={`Remove ${person.full_name}`}
                  className="rounded-lg p-1 text-[#64748b] hover:bg-rose-50 hover:text-rose-600 cursor-pointer sm:order-last"
                >
                  <X className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={dutiesByEmail[key] || ''}
                  onChange={(e) => onChangeDuties({ ...dutiesByEmail, [key]: e.target.value })}
                  placeholder="Duty, e.g. Guest registration"
                  aria-label={`Duty for ${person.full_name}`}
                  className="w-full min-w-0 rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none sm:flex-1"
                />
              </li>
            );
          })}
        </ul>
      )}

      <div
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]" />
          <input
            id="duty-search"
            type="text"
            autoComplete="off"
            value={search}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setSearch(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                // Enter picks the first match instead of saving the event
                e.preventDefault();
                if (search.trim() && people[0]) add([people[0].id]);
              }
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder="Add a person or team"
            className="w-full rounded-xl border border-[#dfe4ed] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
          />
        </div>

        {open && (
          <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[#e5e9f0] bg-white py-1 shadow-sm">
            {people.length === 0 && teams.length === 0 && (
              <p className="px-3 py-2.5 text-xs text-[#64748b]">No one found.</p>
            )}
            {people.slice(0, MAX_RESULTS).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => add([m.id])}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 shrink-0 text-[#b85478]" />
                <span className="font-semibold">{m.full_name}</span>
                <span className="truncate text-xs text-[#64748b]">{m.team}</span>
              </button>
            ))}
            {people.length > MAX_RESULTS && (
              <p className="px-3 py-1.5 text-xs text-[#64748b]">
                {people.length - MAX_RESULTS} more. Type a name to find them.
              </p>
            )}
            {teams.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => add(d.members.map((m) => m.id))}
                className="flex w-full items-center gap-2 border-t border-[#f1f3f8] px-3 py-2 text-left text-sm text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
              >
                <Users className="h-3.5 w-3.5 shrink-0 text-[#b85478]" />
                <span>
                  Everyone in <strong>{d.name}</strong> ({d.members.length})
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
