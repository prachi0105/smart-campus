import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import {
  ALLOWED_MAINT_TRANSITIONS,
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TECHNICIANS,
} from '../../utils/maintenanceHelpers';

/**
 * Modal for inspecting and updating a Maintenance Request's status, technician,
 * cost, completion date, and resolution notes.
 */
export default function MaintenanceDetailsModal({
  isOpen,
  onClose,
  request,
  asset,
  onUpdate,
}) {
  const { register, handleSubmit, reset, watch } = useForm({
    defaultValues: {
      status: 'Pending',
      priority: 'Medium',
      technician: 'Unassigned',
      scheduledDate: '',
      completionDate: '',
      estimatedCost: '',
      actualCost: '',
      notes: '',
    },
  });

  const watchedStatus = watch('status');

  useEffect(() => {
    if (isOpen && request) {
      reset({
        status: request.status,
        priority: request.priority,
        technician: request.technician || 'Unassigned',
        scheduledDate: request.scheduledDate || '',
        completionDate: request.completionDate || '',
        estimatedCost: request.estimatedCost || '',
        actualCost: request.actualCost || '',
        notes: request.notes || '',
      });
    }
  }, [isOpen, request, reset]);

  if (!request) return null;

  const allowedStatuses = ALLOWED_MAINT_TRANSITIONS[request.status] || MAINTENANCE_STATUSES;
  const isTerminal = request.status === 'Completed' || request.status === 'Rejected';

  const handleFormSubmit = (data) => {
    onUpdate(request.id, {
      ...data,
      completionDate:
        data.status === 'Completed' && !data.completionDate ? '2026-11-25' : data.completionDate,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Maintenance Request • ${request.id}`}
      subtitle={`${request.assetName} (${request.assetId}) • ${request.dept}`}
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface"
          >
            Close
          </button>
          <button
            type="submit"
            form="maint-details-form"
            className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary font-label text-label-lg"
          >
            Save Update
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Asset & Ticket Summary */}
        <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StatusBadge label={request.status} />
              <StatusBadge label={request.priority} />
              <span className="px-2 py-0.5 rounded bg-light-surface-container-high font-label text-label-sm text-light-on-surface">
                {request.type || 'Corrective'}
              </span>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Reported: {request.reportedDate}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface">{request.issue}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 font-body text-body-sm text-light-on-surface-variant">
            <span>Reporter: {request.reporter}</span>
            {asset && (
              <>
                <span>Category: {asset.category}</span>
                <span>Location: {asset.location}</span>
                <span>Asset Status: {asset.status}</span>
              </>
            )}
          </div>
        </div>

        {isTerminal && (
          <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex items-center gap-2 text-light-on-surface-variant">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              lock
            </span>
            <p className="font-body text-body-sm">
              This request is <strong className="text-light-on-surface">{request.status}</strong>. Status transitions are locked, though notes and cost details can still be updated.
            </p>
          </div>
        )}

        <form id="maint-details-form" onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="detail-maint-status"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Status
              </label>
              <select
                id="detail-maint-status"
                {...register('status')}
                disabled={isTerminal}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20 disabled:opacity-60"
              >
                {MAINTENANCE_STATUSES.map((st) => (
                  <option key={st} value={st} disabled={!allowedStatuses.includes(st)}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="detail-maint-priority"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Priority
              </label>
              <select
                id="detail-maint-priority"
                {...register('priority')}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              >
                {MAINTENANCE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="detail-maint-tech"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Assign Technician
              </label>
              <select
                id="detail-maint-tech"
                {...register('technician')}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              >
                {MAINTENANCE_TECHNICIANS.map((tech) => (
                  <option key={tech} value={tech}>
                    {tech}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="detail-maint-scheduled"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Scheduled Date
              </label>
              <input
                id="detail-maint-scheduled"
                type="date"
                {...register('scheduledDate')}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              />
            </div>

            <div>
              <label
                htmlFor="detail-maint-est-cost"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Estimated Cost (₹)
              </label>
              <input
                id="detail-maint-est-cost"
                type="number"
                min="0"
                placeholder="e.g. 2500"
                {...register('estimatedCost')}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              />
            </div>

            <div>
              <label
                htmlFor="detail-maint-actual-cost"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Actual Cost (₹)
              </label>
              <input
                id="detail-maint-actual-cost"
                type="number"
                min="0"
                placeholder="e.g. 4500"
                {...register('actualCost')}
                className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              />
            </div>

            {watchedStatus === 'Completed' && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="detail-maint-completion-date"
                  className="block font-label text-label-md text-light-on-surface mb-1"
                >
                  Completion Date
                </label>
                <input
                  id="detail-maint-completion-date"
                  type="date"
                  {...register('completionDate')}
                  className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label
                htmlFor="detail-maint-notes"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Repair / Resolution Notes
              </label>
              <textarea
                id="detail-maint-notes"
                rows={3}
                placeholder="Log diagnostic findings, parts replaced, or resolution details..."
                {...register('notes')}
                className="w-full p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
              />
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
