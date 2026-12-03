import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Sliders,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { createStaffUser, fetchAllProfiles, updateUserProfile } from '../../services/userService';
import {
  getDefaultPermissionsForRole,
  PRIVILEGE_DEFINITIONS,
  ROLE_LABELS,
  ROLES,
  SUGGESTED_ROLES,
} from '../../utils/permissions';
import { useAuth } from '../../hooks/useAuth';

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

function EditUserPrivilegesModal({ user, onClose, onSaved }) {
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
        department: department.trim() || null,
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
              Edit User Name, Role &amp; Privileges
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
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-[#dfe4ed] bg-white px-3 py-2 text-xs text-[#1b2e4b]"
              />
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
              {saving ? 'Saving...' : 'Save Privileges'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UserManagementView() {
  const { profile: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [editingUser, setEditingUser] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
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

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setCreating(true);
    try {
      const created = await createStaffUser(form);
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

          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b2e4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2c4368] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showCreateForm ? 'Close Form' : 'Create New User'}</span>
          </button>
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
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="e.g. MarCom, Operations, Executive, IT"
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

        {/* Users Table */}
        <div className="mt-6 overflow-x-auto">
          {loading ? (
            <p className="py-10 text-center text-xs text-[#64748b]">Loading staff accounts...</p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#eef1f6] text-[11px] font-bold uppercase tracking-wider text-[#8a94a6]">
                  <th className="py-3 pr-4">Staff Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Privileges</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6] text-xs">
                {users.map((u) => {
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
                        <p className="text-[11px] text-[#64748b]">
                          {u.email}
                          {u.department ? ` • ${u.department}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#1b2e4b]">
                        {ROLE_LABELS[u.role] || u.role}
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
          onClose={() => setEditingUser(null)}
          onSaved={(updated) => {
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
            setNotice(`Updated role & privileges for ${updated.full_name}.`);
          }}
        />
      )}
    </div>
  );
}
