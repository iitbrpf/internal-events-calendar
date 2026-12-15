import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Briefcase,
  CheckCircle2,
  Mail,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  addDomainMember,
  createJobDomain,
  deleteJobDomain,
  fetchEventNotifications,
  fetchJobDomainsWithMembers,
  removeDomainMember,
} from '../../services/domainService';
import { APP_TIMEZONE } from '../../services/supabase';

function formatTime(iso) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function DomainsManagementView() {
  const [domains, setDomains] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [newDomain, setNewDomain] = useState({ name: '', description: '' });
  const [addingDomain, setAddingDomain] = useState(false);

  const [activeDomainForMember, setActiveDomainForMember] = useState(null);
  const [newMember, setNewMember] = useState({ full_name: '', email: '', designation: '' });
  const [addingMember, setAddingMember] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [domainData, notifData] = await Promise.all([
        fetchJobDomainsWithMembers(),
        fetchEventNotifications(40),
      ]);
      setDomains(domainData);
      setNotifications(notifData);
    } catch (err) {
      setError(err.message || 'Unable to load job domains.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateDomain = async (e) => {
    e.preventDefault();
    if (!newDomain.name.trim()) return;
    setError(null);
    setNotice(null);
    setAddingDomain(true);
    try {
      const created = await createJobDomain(newDomain);
      setDomains((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewDomain({ name: '', description: '' });
      setNotice(`Created job domain "${created.name}".`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingDomain(false);
    }
  };

  const handleDeleteDomain = async (domain) => {
    if (!window.confirm(`Delete job domain "${domain.name}" and all its listed members?`)) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await deleteJobDomain(domain.id);
      setDomains((prev) => prev.filter((d) => d.id !== domain.id));
      setNotice(`Deleted job domain "${domain.name}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddMember = async (e, domainId) => {
    e.preventDefault();
    if (!newMember.full_name.trim() || !newMember.email.trim()) return;
    setError(null);
    setNotice(null);
    setAddingMember(true);
    try {
      const added = await addDomainMember({
        domain_id: domainId,
        ...newMember,
      });
      setDomains((prev) =>
        prev.map((d) =>
          d.id === domainId ? { ...d, members: [...(d.members || []), added] } : d
        )
      );
      setNewMember({ full_name: '', email: '', designation: '' });
      setActiveDomainForMember(null);
      setNotice(`Added ${added.full_name} (${added.email}) to domain.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (domainId, member) => {
    if (!window.confirm(`Remove ${member.full_name} from this team?`)) return;
    setError(null);
    try {
      await removeDomainMember(member.id);
      setDomains((prev) =>
        prev.map((d) =>
          d.id === domainId
            ? { ...d, members: (d.members || []).filter((m) => m.id !== member.id) }
            : d
        )
      );
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Job Domain Card */}
      <div className="institutional-card p-6">
        <div className="border-b border-[#eef1f6] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
            Team Directory &amp; Notifications
          </p>
          <h2 className="mt-1 text-lg font-extrabold text-[#1b2e4b]">
            Job Domains &amp; Team Members
          </h2>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Add job domains (e.g. MarCom, Operations, IT, Leadership) and their members. Event
            creators can tag whole domains or individuals to send email notifications.
          </p>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* New Domain Form */}
        <form
          onSubmit={handleCreateDomain}
          className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[#e5e9f0] bg-[#fafbfd] p-4 sm:grid-cols-12 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
              Job Domain / Team Name *
            </label>
            <input
              type="text"
              required
              value={newDomain.name}
              onChange={(e) => setNewDomain((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. MarCom, Operations, IT"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={newDomain.description}
              onChange={(e) => setNewDomain((p) => ({ ...p, description: e.target.value }))}
              placeholder="e.g. Marketing & Communications Team"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={addingDomain}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-bold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{addingDomain ? 'Adding...' : 'Add Domain'}</span>
            </button>
          </div>
        </form>

        {/* Domains List */}
        <div className="mt-6 space-y-4">
          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748b]">Loading job domains...</p>
          ) : domains.length === 0 ? (
            <div className="py-10 text-center">
              <Briefcase className="mx-auto h-8 w-8 text-[#9aa5b6]" />
              <p className="mt-2 text-sm font-bold text-[#1b2e4b]">No job domains added yet</p>
              <p className="mt-1 text-xs text-[#64748b]">
                Add your first domain above (e.g. MarCom or Operations) and add team members to it.
              </p>
            </div>
          ) : (
            domains.map((domain) => (
              <div
                key={domain.id}
                className="rounded-2xl border border-[#e5e9f0] bg-white p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1f6] pb-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#1b2e4b] flex items-center gap-2">
                      <Users className="h-4 w-4 text-[#b85478]" />
                      <span>{domain.name}</span>
                      <span className="rounded-full bg-[#f3f5fa] px-2 py-0.5 text-[10.5px] font-bold text-[#475569]">
                        {(domain.members || []).length}{' '}
                        {(domain.members || []).length === 1 ? 'member' : 'members'}
                      </span>
                    </h3>
                    {domain.description && (
                      <p className="mt-0.5 text-xs text-[#64748b]">{domain.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveDomainForMember((prev) =>
                          prev === domain.id ? null : domain.id
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#eddbe3] bg-[#fdf5f8] px-3 py-1.5 text-xs font-bold text-[#b85478] hover:bg-[#fce7f0] cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Add Member</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDomain(domain)}
                      title="Delete domain"
                      className="inline-flex items-center rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Add Member Form */}
                {activeDomainForMember === domain.id && (
                  <form
                    onSubmit={(e) => handleAddMember(e, domain.id)}
                    className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-[#e5e9f0] bg-[#fafbfd] p-3.5 sm:grid-cols-12 items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#1b2e4b] mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newMember.full_name}
                        onChange={(e) =>
                          setNewMember((p) => ({ ...p, full_name: e.target.value }))
                        }
                        placeholder="e.g. Priya Nair"
                        className="w-full rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-bold text-[#1b2e4b] mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={newMember.email}
                        onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                        placeholder="priya@iitbresearchpark.com"
                        className="w-full rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#1b2e4b] mb-1">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={newMember.designation}
                        onChange={(e) =>
                          setNewMember((p) => ({ ...p, designation: e.target.value }))
                        }
                        placeholder="e.g. Manager"
                        className="w-full rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={addingMember}
                        className="w-full rounded-lg bg-[#1b2e4b] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
                      >
                        {addingMember ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Members List */}
                {(domain.members || []).length === 0 ? (
                  <p className="mt-3 text-xs text-[#8a94a6]">No members added to this domain yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#eef1f6] text-xs">
                    {domain.members.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <span className="font-bold text-[#1b2e4b]">{m.full_name}</span>
                          {m.designation && (
                            <span className="ml-1.5 text-[#8a94a6]">• {m.designation}</span>
                          )}
                          <p className="text-[11px] text-[#64748b]">{m.email}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(domain.id, m)}
                          className="rounded-lg p-1 text-[#8a94a6] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Remove member"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Email Notification Log */}
      <div className="institutional-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Bell className="h-4 w-4 text-[#b85478]" />
          <div>
            <h3 className="text-base font-bold text-[#1b2e4b]">
              Email &amp; Duty Notifications Log
            </h3>
            <p className="text-xs text-[#64748b]">
              Tracks every Outlook / Microsoft 365 email and duty assignment sent when events are
              created or updated.
            </p>
          </div>
        </div>

        {notifications.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#64748b]">
            No email notifications triggered yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                  <th className="py-2.5 pr-4">When</th>
                  <th className="py-2.5 px-4">Recipient</th>
                  <th className="py-2.5 px-4">Team / Domain</th>
                  <th className="py-2.5 px-4">Assigned Duty</th>
                  <th className="py-2.5 px-4">Event</th>
                  <th className="py-2.5 pl-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6]">
                {notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-[#64748b]">
                      {formatTime(n.created_at)}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-[#1b2e4b]">{n.recipient_name}</p>
                      <p className="text-[11px] text-[#64748b] inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        <span>{n.recipient_email}</span>
                      </p>
                    </td>
                    <td className="py-2.5 px-4 text-[#475569]">{n.domain_name || 'Individual'}</td>
                    <td className="py-2.5 px-4">
                      {n.duty ? (
                        <span className="inline-flex rounded-lg bg-[#fce7f0] px-2 py-0.5 text-[11px] font-bold text-[#b85478]">
                          {n.duty}
                        </span>
                      ) : (
                        <span className="text-[#9aa5b6]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#1b2e4b]">
                      {n.event?.title || n.subject}
                    </td>
                    <td className="py-2.5 pl-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${
                          n.status === 'SENT'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : n.status === 'FAILED'
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : 'bg-sky-50 border-sky-200 text-sky-700'
                        }`}
                      >
                        {n.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
