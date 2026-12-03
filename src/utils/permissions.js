export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  CEO: 'CEO',
  HEAD_OF_OFFICE: 'HEAD_OF_OFFICE',
  MARKETING: 'MARKETING',
});

export const ROLE_LABELS = Object.freeze({
  SUPER_ADMIN: 'Super Admin',
  CEO: 'CEO',
  HEAD_OF_OFFICE: 'Prof-in-Charge (PIC)',
  MARKETING: 'Marketing',
});

export const ROLE_HOME_PATH = Object.freeze({
  SUPER_ADMIN: '/admin',
  CEO: '/ceo',
  HEAD_OF_OFFICE: '/head-of-office',
  MARKETING: '/marketing',
});

export const SUGGESTED_ROLES = [
  'SUPER_ADMIN',
  'CEO',
  'HEAD_OF_OFFICE',
  'MARKETING',
  'Event Coordinator',
  'Faculty Advisor',
  'Dean',
  'PR Manager',
];

/**
 * Determine the best landing route for both standard and custom role names
 * based on the user's dynamic privileges.
 */
export function getHomePathForProfile(profile) {
  if (!profile) return '/login';
  if (ROLE_HOME_PATH[profile.role]) {
    return ROLE_HOME_PATH[profile.role];
  }
  const perms = resolveUserPermissions(profile);
  if (perms.canManageUsers || perms.canViewAuditLogs) return '/admin';
  if (perms.canApproveOrReject || perms.canPublishEvent || perms.canImportExcel) {
    return '/marketing';
  }
  return '/calendar-editor';
}

export const EVENT_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
});

export const STATUS_META = Object.freeze({
  DRAFT: { label: 'Draft', bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-400' },
  PENDING_APPROVAL: { label: 'Pending Approval', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  APPROVED: { label: 'Approved', bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500' },
  REJECTED: { label: 'Rejected', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500' },
  PUBLISHED: { label: 'Published', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  ARCHIVED: { label: 'Archived', bg: 'bg-zinc-100', text: 'text-zinc-600', dot: 'bg-zinc-400' },
});

export const PRIVILEGE_DEFINITIONS = [
  { key: 'can_create_events', label: 'Create Events' },
  { key: 'can_edit_events', label: 'Edit Events' },
  { key: 'can_delete_events', label: 'Delete Events' },
  { key: 'can_approve_events', label: 'Approve / Reject Events' },
  { key: 'can_publish_events', label: 'Publish to Public Calendar' },
  { key: 'can_import_excel', label: 'Import Excel' },
  { key: 'can_export_excel', label: 'Export Excel / CSV' },
  { key: 'can_manage_users', label: 'Manage Users & Privileges' },
  { key: 'can_view_audit_logs', label: 'View Audit Logs' },
];

export function getDefaultPermissionsForRole(role) {
  switch (role) {
    case ROLES.SUPER_ADMIN:
      return {
        can_create_events: true,
        can_edit_events: true,
        can_delete_events: true,
        can_approve_events: true,
        can_publish_events: true,
        can_import_excel: true,
        can_export_excel: true,
        can_manage_users: true,
        can_view_audit_logs: true,
      };
    case ROLES.CEO:
      return {
        can_create_events: true,
        can_edit_events: true,
        can_delete_events: false,
        can_approve_events: false,
        can_publish_events: false,
        can_import_excel: false,
        can_export_excel: true,
        can_manage_users: false,
        can_view_audit_logs: false,
      };
    case ROLES.HEAD_OF_OFFICE:
      return {
        can_create_events: true,
        can_edit_events: true,
        can_delete_events: false,
        can_approve_events: false,
        can_publish_events: false,
        can_import_excel: true,
        can_export_excel: true,
        can_manage_users: false,
        can_view_audit_logs: false,
      };
    case ROLES.MARKETING:
    default:
      return {
        can_create_events: true,
        can_edit_events: true,
        can_delete_events: false,
        can_approve_events: true,
        can_publish_events: true,
        can_import_excel: true,
        can_export_excel: true,
        can_manage_users: false,
        can_view_audit_logs: false,
      };
  }
}

/**
 * Resolve dynamic permissions from PostgreSQL `profile.permissions` JSONB
 * with role defaults as fallback.
 */
export function resolveUserPermissions(profile) {
  const defaults = getDefaultPermissionsForRole(profile?.role);
  const stored = profile?.permissions && typeof profile.permissions === 'object'
    ? profile.permissions
    : {};
  const merged = { ...defaults, ...stored };

  if (profile?.role === ROLES.SUPER_ADMIN) {
    Object.keys(merged).forEach((k) => {
      merged[k] = true;
    });
  }

  return {
    ...merged,
    canCreateEvent: Boolean(merged.can_create_events),
    canEditAnyEvent:
      profile?.role === ROLES.SUPER_ADMIN ||
      ([ROLES.CEO, ROLES.HEAD_OF_OFFICE].includes(profile?.role) &&
        Boolean(merged.can_edit_events)),
    canEditTeamEvent: profile?.role === ROLES.MARKETING && Boolean(merged.can_edit_events),
    canDeleteEvent: Boolean(merged.can_delete_events),
    canSubmitForApproval: Boolean(merged.can_create_events || merged.can_edit_events),
    canApproveOrReject: Boolean(merged.can_approve_events),
    canPublishEvent: Boolean(merged.can_publish_events),
    canImportExcel: Boolean(merged.can_import_excel),
    canExportExcel: Boolean(merged.can_export_excel),
    canManageUsers: Boolean(merged.can_manage_users),
    canViewAuditLogs: Boolean(merged.can_view_audit_logs),
  };
}

export function canUserEditEvent(profile, event) {
  if (!profile || !event) return false;
  const perms = resolveUserPermissions(profile);
  if (!perms.can_edit_events) return false;

  if (profile.role === ROLES.SUPER_ADMIN) return true;
  if ([ROLES.CEO, ROLES.HEAD_OF_OFFICE].includes(profile.role)) return true;

  if (profile.role === ROLES.MARKETING) {
    if (event.created_by === profile.id) return true;
    const creator = event.creator;
    if (creator && creator.role === ROLES.MARKETING) {
      const myDept = (profile.department || '').trim().toLowerCase();
      const creatorDept = (creator.department || '').trim().toLowerCase();
      return myDept === creatorDept;
    }
    return false;
  }

  // Custom role with can_edit_events enabled
  return true;
}
