export const ROLES = Object.freeze({
  SUPER_ADMIN: 'Super Admin',
  DEPARTMENT_ADMIN: 'Department Admin',
  FACULTY: 'Faculty',
  STUDENT: 'Student',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

/**
 * Centralized RBAC permission matrix aligned with Phase 5 requirements.
 */
export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.SUPER_ADMIN]: {
    scope: 'global',
    permissions: ['*'],
  },
  [ROLES.DEPARTMENT_ADMIN]: {
    scope: 'department',
    permissions: [
      'users:read:department',
      'users:manage:department',
      'departments:read:own',
      'assets:read:department',
      'assets:manage:department',
      'assignments:manage:department',
      'maintenance:manage:department',
      'notices:manage:department',
      'display-screens:manage:department',
      'analytics:read:department',
    ],
  },
  [ROLES.FACULTY]: {
    scope: 'department',
    permissions: [
      'assets:read:assigned',
      'assets:read:department',
      'assignments:read:own',
      'maintenance:create',
      'maintenance:read:own',
      'notices:read:authorized',
    ],
  },
  [ROLES.STUDENT]: {
    scope: 'self',
    permissions: [
      'assets:read:authorized',
      'assignments:request',
      'assignments:read:own',
      'notices:read:authorized',
    ],
  },
});
