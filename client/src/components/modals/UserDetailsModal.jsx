import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

/**
 * User details and account management modal (edit, toggle status, delete).
 */
export default function UserDetailsModal({
  user,
  onClose,
  onEdit,
  onToggleStatus,
  onDelete,
}) {
  if (!user) return null;

  const isActive = user.status === 'Active';
  const deptLabel =
    user.dept ||
    (typeof user.department === 'string'
      ? user.department
      : user.department?.code || user.department?.name || 'Unassigned');
  const assignedCount = user.assignedAssets ?? 0;

  return (
    <Modal
      isOpen={Boolean(user)}
      onClose={onClose}
      title={user.name}
      subtitle={`${user.id} · ${user.email}`}
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onDelete?.(user)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-error/30 text-light-error hover:bg-light-error-container/40 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete
            </span>
            <span className="font-label text-label-md">Delete</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleStatus?.(user)}
              className="px-3.5 py-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors"
            >
              <span className="font-label text-label-md">
                {isActive ? 'Deactivate' : 'Activate'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onEdit?.(user)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary/90 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                edit
              </span>
              <span className="font-label text-label-md">Edit User</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant">
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${user.avatarTone}`}
          >
            <span className="font-title text-title-sm">{user.initials}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-title text-title-sm text-light-on-surface truncate">{user.name}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              {user.email}
            </p>
          </div>
          <StatusBadge label={user.status} />
        </div>

        <div className="grid grid-cols-2 gap-3 text-body-sm">
          <div className="p-3 rounded border border-light-outline-variant">
            <p className="font-label text-label-sm text-light-outline">User ID</p>
            <p className="font-mono text-mono-sm text-light-on-surface mt-1">
              {user.userCode || user.id}
            </p>
          </div>
          <div className="p-3 rounded border border-light-outline-variant">
            <p className="font-label text-label-sm text-light-outline">Assigned Role</p>
            <div className="mt-1">
              <StatusBadge label={user.role} tone={user.roleTone} />
            </div>
          </div>
          <div className="p-3 rounded border border-light-outline-variant">
            <p className="font-label text-label-sm text-light-outline">Department</p>
            <p className="font-body text-body-sm text-light-on-surface mt-1">{deptLabel}</p>
          </div>
          <div className="p-3 rounded border border-light-outline-variant">
            <p className="font-label text-label-sm text-light-outline">Assigned Assets</p>
            <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-1">
              {assignedCount} {assignedCount === 1 ? 'asset' : 'assets'}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
