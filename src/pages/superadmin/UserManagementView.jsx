import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Plus,
  Search,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  createStaffUser,
  deleteStaffUser,
  fetchAllProfiles,
  updateUserProfile,
} from '../../services/userService';
import { fetchJobDomainsWithMembers } from '../../services/domainService';
import {
  getDefaultPermissionsForRole,
  getDepartmentSlug,
  PRIVILEGE_DEFINITIONS,
  ROLE_LABELS,
  ROLES,
  SUGGESTED_DEPARTMENTS,
  SUGGESTED_ROLES,
} from '../../utils/permissions';
import { useAuth } from '../../hooks/useAuth';

const ZERO_PERMISSIONS = Object.freeze({
  can_create_events: false,
  can_edit_events: false,
  can_delete_events: false,
  can_approve_events: false,
  can_publish_events: false,
  can_import_excel: false,
  can_export_excel: false,
  can_manage_users: false,
  can_view_audit_logs: false,
});

const DEPARTMENT_LIST_ID = 'department-suggestions';
const NO_DEPARTMENT = '__none__';

const compareText = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });

/** Reuse an existing spelling so "finance" and "Finance" stay one department. */
function normalizeDepartment(value, knownDepartments) {
  const typed = value.trim().replace(/\s+/g, ' ');
  if (!typed) return null;
  return knownDepartments.find((d) => d.toLowerCase() === typed.toLowerCase()) || typed;
}

function PrivilegesGrid({ permissions, disabled = false, onToggle }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {PRIVILEGE_DEFINITIONS.map((priv) => {
        const checked = Boolean(permissions?.[priv.key]);
        return (
          <label
            key={priv.key}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              checked
                ? 'border-[#1b2e4b]/30 bg-[#f3f5fa] text-[#1b2e4b]'
                : 'border-[#e5e9f0] bg-white text-[#64748b]'
            } ${disabled ? 'opacity-60' : 'cursor-pointer hover:border-[#1b2e4b]/40'}`}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled}
              onChange={() => onToggle(priv.key)}
              className="h-4 w-4 accent-[#1b2e4b] cursor-pointer"
            />
            <span>{priv.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function EditUserPrivilegesModal({ user, departments, onClose, onSaved }) {
  const [fullName, setFullName] = useState(user.full_name || '');
  const [department, setDepartment] = useState(user.department || '');
  const [role, setRole] = useState(user.role);
  const [permissions, setPermissions] = useState(() => ({
    ...getDefaultPermissionsForRole(user.role),
    ...(user.permissions || {}),
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleRoleChange = (nextRole) => {
    setRole(nextRole);
    if (Object.values(ROLES).includes(nextRole)) {
      setPermissions(getDefaultPermissionsForRole(nextRole));
    }
  };

  const handleToggle = (key) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await updateUserProfile(user.id, {
        full_name: fullName.trim(),
        department: normalizeDepartment(department, departments),
        role: role.trim(),
        permissions,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to update user privileges.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b2e4b]/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Edit User Role and Privileges"
    >
      <div className="institutional-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[#eef1f6] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
              Dynamic Access Control
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#1b2e4b]">
              Edit User Role, Department &amp; Privileges
            </h2>
            <p className="mt-0.5 text-xs text-[#64748b]">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-1.5 text-[#64748b] hover:bg-[#f3f5fa] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                Display Name * (shown as &ldquo;Welcome, Name&rdquo;)
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Dr. Rajesh Sharma"
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#1b2e4b] mb-1">Department</label>
              <input
                type="text"
                maxLength={60}
                list={DEPARTMENT_LIST_ID}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Finance"
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
              />
              <p className="mt-1 truncate text-[11px] text-[#64748b]">
                Workspace address: /{getDepartmentSlug(department)}/{user.id}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
              Role Name * (pick a preset or type any custom role)
            </label>
            <input
              type="text"
              required
              maxLength={60}
              list="edit-role-suggestions"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
              placeholder="e.g. Dean, Event Coordinator, CEO, MARKETING..."
              className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs font-semibold text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            />
            <datalist id="edit-role-suggestions">
              {SUGGESTED_ROLES.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-[#1b2e4b]">
                Granular Privileges (Enforced by PostgreSQL RLS)
              </p>
              <button
                type="button"
                onClick={() => setPermissions(getDefaultPermissionsForRole(role))}
                className="text-[11px] font-semibold text-[#b85478] hover:underline cursor-pointer"
              >
                Reset to role defaults
              </button>
            </div>
            <PrivilegesGrid
              permissions={
                role === ROLES.SUPER_ADMIN
                  ? getDefaultPermissionsForRole(ROLES.SUPER_ADMIN)
                  : permissions
              }
              disabled={role === ROLES.SUPER_ADMIN}
              onToggle={handleToggle}
            />
            {role === ROLES.SUPER_ADMIN && (
              <p className="mt-2 text-[11px] text-[#64748b]">
                Super Admin always has all privileges enabled.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#eef1f6] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#dfe4ed] bg-white px-4 py-2 text-xs font-semibold text-[#475569] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#1b2e4b] px-5 py-2 text-xs font-bold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UserManagementView() {
  const { profile: currentAdmin, refreshProfile } = useAuth();
  // The database only lets a Super Admin change existing profiles
  const isSuperAdmin = currentAdmin?.role === ROLES.SUPER_ADMIN;
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showBulkPanel, setShowBulkPanel] = useState(false);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [bulkPassword, setBulkPassword] = useState('');
  const [showBulkPwd, setShowBulkPwd] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(null); // { current, total, currentName }
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: ROLES.MARKETING,
    department: '',
    permissions: getDefaultPermissionsForRole(ROLES.MARKETING),
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllProfiles();
      setUsers(data);
    } catch (err) {
      setError(err.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const departmentOptions = useMemo(() => {
    const byKey = new Map();
    for (const u of users) {
      const name = (u.department || '').trim();
      if (name && !byKey.has(name.toLowerCase())) byKey.set(name.toLowerCase(), name);
    }
    return [...byKey.values()].sort(compareText);
  }, [users]);

  const departmentSuggestions = useMemo(() => {
    const used = new Set(departmentOptions.map((d) => d.toLowerCase()));
    return [
      ...departmentOptions,
      ...SUGGESTED_DEPARTMENTS.filter((d) => !used.has(d.toLowerCase())),
    ].sort(compareText);
  }, [departmentOptions]);

  const roleOptions = useMemo(
    () =>
      [...new Set(users.map((u) => u.role))].sort((a, b) =>
        compareText(ROLE_LABELS[a] || a, ROLE_LABELS[b] || b)
      ),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return users.filter((u) => {
      const department = (u.department || '').trim();
      if (departmentFilter === NO_DEPARTMENT && department) return false;
      if (
        departmentFilter &&
        departmentFilter !== NO_DEPARTMENT &&
        department.toLowerCase() !== departmentFilter.toLowerCase()
      ) {
        return false;
      }
      if (roleFilter && u.role !== roleFilter) return false;
      const haystack = [u.full_name, u.email, u.role, ROLE_LABELS[u.role], department]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }, [users, search, departmentFilter, roleFilter]);

  const hasFilters = Boolean(search.trim() || departmentFilter || roleFilter);
  const clearFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setRoleFilter('');
  };

  const handleToggleActive = async (user) => {
    setError(null);
    setNotice(null);
    setUpdatingId(user.id);
    try {
      const updated = await updateUserProfile(user.id, { is_active: !user.is_active });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      setNotice(
        `${updated.full_name} is now ${updated.is_active ? 'active' : 'deactivated'}.`
      );
    } catch (err) {
      setError(err.message || 'Failed to update account status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteUser = async (user) => {
    const ok = window.confirm(
      `Permanently delete "${user.full_name}" (${user.email})?\n\nThis removes their login account and cannot be undone. Existing events and audit logs are preserved.`
    );
    if (!ok) return;

    setError(null);
    setNotice(null);
    setUpdatingId(user.id);
    try {
      await deleteStaffUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setNotice(`Permanently deleted user ${user.full_name} (${user.email}).`);
    } catch (err) {
      setError(err.message || 'Failed to delete user.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setCreating(true);
    try {
      const created = await createStaffUser({
        ...form,
        department: normalizeDepartment(form.department, departmentSuggestions),
      });
      setUsers((prev) => [created, ...prev]);
      setForm({
        full_name: '',
        email: '',
        password: '',
        role: ROLES.MARKETING,
        department: '',
        permissions: getDefaultPermissionsForRole(ROLES.MARKETING),
      });
      setShowCreateForm(false);
      setNotice(
        `Created staff account for ${created.full_name} (${ROLE_LABELS[created.role] || created.role}).`
      );
    } catch (err) {
      setError(err.message || 'Failed to create user.');
    } finally {
      setCreating(false);
    }
  };

  const openBulkPanel = async () => {
    const next = !showBulkPanel;
    setShowBulkPanel(next);
    if (next) {
      setShowCreateForm(false);
      setLoadingTeam(true);
      setError(null);
      try {
        const domains = await fetchJobDomainsWithMembers();
        const flat = [];
        const seenEmails = new Set();
        for (const d of domains) {
          for (const m of d.members || []) {
            const emailKey = m.email.trim().toLowerCase();
            if (seenEmails.has(emailKey)) continue;
            seenEmails.add(emailKey);
            flat.push({
              full_name: m.full_name,
              email: emailKey,
              role: (m.designation || 'Team Member').slice(0, 60),
              department: d.name,
            });
          }
        }
        setTeamMembers(flat);
      } catch (err) {
        setError(err.message || 'Failed to load team members from Job Domains.');
      } finally {
        setLoadingTeam(false);
      }
    }
  };

  const existingEmails = new Set(users.map((u) => (u.email || '').trim().toLowerCase()));
  const missingTeamMembers = teamMembers.filter((m) => !existingEmails.has(m.email));

  const handleBulkProvision = async (e) => {
    e.preventDefault();
    if (bulkPassword.length < 10) {
      setError('Temporary password must be at least 10 characters long.');
      return;
    }
    if (missingTeamMembers.length === 0) return;

    const ok = window.confirm(
      `Create login accounts for ${missingTeamMembers.length} ASPIRE team member(s) with ZERO privileges by default?\n\nExisting accounts will be left untouched.`
    );
    if (!ok) return;

    setError(null);
    setNotice(null);
    let createdCount = 0;
    const failures = [];

    for (let i = 0; i < missingTeamMembers.length; i++) {
      const m = missingTeamMembers[i];
      setBulkProgress({
        current: i + 1,
        total: missingTeamMembers.length,
        currentName: m.full_name,
      });
      try {
        const created = await createStaffUser({
          full_name: m.full_name,
          email: m.email,
          password: bulkPassword,
          role: m.role,
          department: m.department,
          permissions: ZERO_PERMISSIONS,
        });
        if (created) {
          setUsers((prev) => [created, ...prev]);
          createdCount++;
        }
      } catch (err) {
        failures.push(`${m.email}: ${err.message}`);
      }
    }

    setBulkProgress(null);
    setBulkPassword('');
    if (failures.length > 0) {
      setError(
        `Provisioned ${createdCount} account(s), but ${failures.length} failed: ${failures.slice(0, 3).join(' | ')}`
      );
    } else {
      setShowBulkPanel(false);
      setNotice(
        `Successfully created ${createdCount} team member account(s) with 0/9 privileges. You can grant access to any user individually via "Edit Privileges".`
      );
    }
  };

  const countEnabledPrivileges = (user) => {
    const effective =
      user.role === ROLES.SUPER_ADMIN
        ? getDefaultPermissionsForRole(ROLES.SUPER_ADMIN)
        : { ...getDefaultPermissionsForRole(user.role), ...(user.permissions || {}) };
    return PRIVILEGE_DEFINITIONS.filter((p) => Boolean(effective[p.key])).length;
  };

  return (
    <div className="space-y-6">
      <div className="institutional-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#b85478]">
              Dynamic Access Control
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#1b2e4b]">
              User &amp; Privilege Management
            </h2>
            <p className="mt-0.5 text-xs text-[#64748b]">
              Create new staff accounts, assign roles, and customize individual privileges
              dynamically. All changes are stored in PostgreSQL and enforced by RLS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openBulkPanel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#eddbe3] bg-[#fdf5f8] px-3.5 py-2 text-xs font-bold text-[#b85478] hover:bg-[#fce7f0] transition-colors cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span>{showBulkPanel ? 'Close Bulk Sync' : 'Provision Team (0 Access)'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBulkPanel(false);
                setShowCreateForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c4368] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showCreateForm ? 'Close Form' : 'Create New User'}</span>
            </button>
          </div>
        </div>

        {/* Bulk Provision Team Members from Job Domains (0/9 Permissions) */}
        {showBulkPanel && (
          <form
            onSubmit={handleBulkProvision}
            className="mt-5 space-y-4 rounded-xl border border-[#e5d5de] bg-[#fdf9fb] p-5"
          >
            <div>
              <p className="text-xs font-extrabold text-[#1b2e4b]">
                Bulk Provision ASPIRE Team Members (Zero Access by Default)
              </p>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Creates login accounts for everyone in <strong>Teams &amp; Domains</strong> who
                doesn&apos;t already have an account. Every new user gets <strong>0 / 9</strong>{' '}
                privileges (read-only calendar + duty notifications) until you grant access.
              </p>
            </div>

            {loadingTeam ? (
              <p className="text-xs text-[#64748b]">Checking team directory...</p>
            ) : teamMembers.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                No members found in Teams &amp; Domains yet. Run <code>seed_aspire_teams.sql</code>{' '}
                in Supabase SQL Editor first.
              </p>
            ) : missingTeamMembers.length === 0 ? (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                All {teamMembers.length} team members already have login accounts!
              </p>
            ) : (
              <>
                <div className="rounded-lg border border-[#e7ebf2] bg-white p-3">
                  <p className="text-[11px] font-bold text-[#1b2e4b] mb-2">
                    {missingTeamMembers.length} member(s) will be created (
                    {teamMembers.length - missingTeamMembers.length} already exist &amp; will be
                    skipped):
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {missingTeamMembers.map((m) => (
                      <span
                        key={m.email}
                        className="inline-flex items-center gap-1 rounded-full border border-[#e5e9f0] bg-[#f8f9fc] px-2.5 py-0.5 text-[10.5px] font-medium text-[#1b2e4b]"
                      >
                        <span>{m.full_name}</span>
                        <span className="text-[#8a94a6]">({m.email})</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-bold text-[#1b2e4b] mb-1">
                      Temporary Initial Password for New Accounts * (min 10 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showBulkPwd ? 'text' : 'password'}
                        required
                        minLength={10}
                        disabled={Boolean(bulkProgress)}
                        value={bulkPassword}
                        onChange={(e) => setBulkPassword(e.target.value)}
                        placeholder="e.g. Aspire@2026#Temp"
                        className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 pr-9 text-xs text-[#1b2e4b]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowBulkPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a94a6] hover:text-[#1b2e4b] cursor-pointer"
                        aria-label={showBulkPwd ? 'Hide password' : 'Show password'}
                      >
                        {showBulkPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <button
                      type="submit"
                      disabled={Boolean(bulkProgress)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b85478] px-4 py-2 text-xs font-bold text-white hover:bg-[#9c4263] disabled:opacity-60 cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        {bulkProgress
                          ? `Creating ${bulkProgress.current}/${bulkProgress.total}: ${bulkProgress.currentName}`
                          : `Provision ${missingTeamMembers.length} Accounts (0 Access)`}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </form>
        )}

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

        {/* Create User Form with Dynamic Privilege Checkboxes */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateUser}
            className="mt-5 space-y-4 rounded-xl border border-[#e5e9f0] bg-[#fafbfd] p-5"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">
                  Password (min 10 chars) *
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">
                  Role Name * (preset or custom text)
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  list="create-role-suggestions"
                  value={form.role}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      role: nextRole,
                      permissions: Object.values(ROLES).includes(nextRole)
                        ? getDefaultPermissionsForRole(nextRole)
                        : prev.permissions,
                    }));
                  }}
                  placeholder="e.g. Dean, Event Coordinator, MARKETING..."
                  className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs font-semibold text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
                />
                <datalist id="create-role-suggestions">
                  {SUGGESTED_ROLES.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#1b2e4b] mb-1">
                  Department
                </label>
                <input
                  type="text"
                  maxLength={60}
                  list={DEPARTMENT_LIST_ID}
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g. Finance, Marketing, Operations, IT"
                  className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#1b2e4b] mb-2">
                Assign Privileges (customized per user)
              </p>
              <PrivilegesGrid
                permissions={form.permissions}
                disabled={form.role === ROLES.SUPER_ADMIN}
                onToggle={(key) =>
                  setForm((prev) => ({
                    ...prev,
                    permissions: {
                      ...prev.permissions,
                      [key]: !prev.permissions[key],
                    },
                  }))
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-[#dfe4ed] bg-white px-4 py-2 text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
              >
                {creating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        )}

        <datalist id={DEPARTMENT_LIST_ID}>
          {departmentSuggestions.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>

        {/* Search & Filters */}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a94a6]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, role or department"
              aria-label="Search users"
              className="w-full rounded-xl border border-[#dfe4ed] bg-white py-2 pl-9 pr-3 text-xs text-[#1b2e4b] focus:border-[#1b2e4b] focus:outline-none"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
          >
            <option value="">All departments</option>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
            <option value={NO_DEPARTMENT}>No department set</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
          >
            <option value="">All roles</option>
            {roleOptions.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r] || r}
              </option>
            ))}
          </select>
        </div>
        {!loading && (
          <p className="mt-2 text-[11px] text-[#64748b]" aria-live="polite">
            {hasFilters
              ? `Showing ${filteredUsers.length} of ${users.length} users`
              : `${users.length} users`}
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-2 font-semibold text-[#b85478] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </p>
        )}

        {/* Users Table */}
        <div className="mt-3 overflow-x-auto">
          {loading ? (
            <p className="py-10 text-center text-xs text-[#64748b]">Loading staff accounts...</p>
          ) : filteredUsers.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#64748b]">
              {hasFilters ? 'No users match your search.' : 'No staff accounts yet.'}
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                  <th className="py-3 pr-4">Staff Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Privileges</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6] text-xs">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentAdmin?.id;
                  const busy = updatingId === u.id;
                  const enabledCount = countEnabledPrivileges(u);
                  return (
                    <tr key={u.id} className="hover:bg-[#fafbfd]">
                      <td className="py-3.5 pr-4">
                        <p className="font-bold text-[#1b2e4b] flex items-center gap-1.5">
                          <span>{u.full_name}</span>
                          {isSelf && (
                            <span className="rounded bg-[#fce7f0] px-1.5 py-0.5 text-[10px] font-bold text-[#b85478]">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#64748b]">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#1b2e4b]">
                        {ROLE_LABELS[u.role] || u.role}
                      </td>
                      <td className="py-3.5 px-4 text-[#1b2e4b]">
                        {u.department ||
                          (isSuperAdmin ? (
                            <button
                              type="button"
                              onClick={() => setEditingUser(u)}
                              className="font-semibold text-[#b85478] hover:underline cursor-pointer"
                            >
                              Add department
                            </button>
                          ) : (
                            <span className="text-[#8a94a6]">Not set</span>
                          ))}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="rounded-lg bg-[#f3f5fa] px-2.5 py-1 text-[11px] font-bold text-[#1b2e4b]">
                          {enabledCount} / {PRIVILEGE_DEFINITIONS.length} enabled
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              u.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3.5 pl-4 text-right whitespace-nowrap space-x-1.5">
                        {isSuperAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingUser(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#dfe4ed] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1b2e4b] hover:bg-[#f3f5fa] cursor-pointer"
                            >
                              <Sliders className="h-3.5 w-3.5 text-[#b85478]" />
                              <span>Edit User</span>
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleActive(u)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                                u.is_active
                                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {u.is_active ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  <span>Deactivate</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  <span>Activate</span>
                                </>
                              )}
                            </button>
                          </>
                        )}

                        {!isSelf && (isSuperAdmin || u.role !== ROLES.SUPER_ADMIN) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteUser(u)}
                            title="Permanently delete user"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#f3f5fa] px-4 py-3 text-[11px] text-[#475569]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#1b2e4b]" />
          <span>
            New user creation uses the server-side <code>admin-create-user</code> Edge Function.
            Deploy it once with <code>npx supabase functions deploy admin-create-user</code>.
          </span>
        </div>
      </div>

      {editingUser && (
        <EditUserPrivilegesModal
          user={editingUser}
          departments={departmentSuggestions}
          onClose={() => setEditingUser(null)}
          onSaved={(updated) => {
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
            setNotice(`Updated ${updated.full_name}.`);
            // Your own address and menu follow your new department and role at once
            if (updated.id === currentAdmin?.id) refreshProfile();
          }}
        />
      )}
    </div>
  );
}
