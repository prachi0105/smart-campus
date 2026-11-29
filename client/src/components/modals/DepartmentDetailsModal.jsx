import Modal from '../common/Modal';

/**
 * Department details modal showing HOD, faculty/student/asset counts, asset summary,
 * key faculty members, and recent department activity.
 */
export default function DepartmentDetailsModal({ department, onClose, onEdit }) {
  if (!department) return null;

  return (
    <Modal
      isOpen={Boolean(department)}
      onClose={onClose}
      size="xl"
      title={department.name}
      subtitle={`${department.code} · ${department.status}`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="font-label text-label-md">Close</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(department)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 transition-opacity duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit
            </span>
            <span className="font-label text-label-md">Edit Department</span>
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant">
          <div className="w-9 h-9 rounded bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {department.icon || 'domain'}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {department.description}
          </p>
        </div>

        {/* HOD & Counts Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
            <p className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Head of Department
            </p>
            <p className="font-title text-title-sm text-light-on-surface mt-1">
              {department.hod}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {department.hodContact}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant">
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">Faculty</p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums mt-0.5">
                {department.faculty}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">Students</p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums mt-0.5">
                {department.students}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant">Assets</p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums mt-0.5">
                {department.assets}
              </p>
            </div>
          </div>
        </div>

        {/* Asset Summary & Key Faculty */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
            <h3 className="font-title text-title-sm text-light-on-surface mb-2.5">
              Department Asset Summary
            </h3>
            <ul className="flex flex-col gap-2">
              {(department.assetSummary || []).map((a) => (
                <li key={a.label} className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {a.label}
                  </span>
                  <span className="font-label text-label-md text-light-on-surface tabular-nums">
                    {a.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
            <h3 className="font-title text-title-sm text-light-on-surface mb-2.5">
              Key Faculty Members
            </h3>
            <ul className="flex flex-col gap-2">
              {(department.facultyList || []).map((f) => (
                <li key={f} className="font-body text-body-sm text-light-on-surface">
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Recent Department Activity */}
        <div className="p-4 rounded-md border border-light-outline-variant bg-light-surface-container-low">
          <h3 className="font-title text-title-sm text-light-on-surface mb-2.5">
            Recent Department Activity
          </h3>
          <ul className="flex flex-col gap-2">
            {(department.activity || []).map((act) => (
              <li key={act} className="font-body text-body-sm text-light-on-surface-variant">
                • {act}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
