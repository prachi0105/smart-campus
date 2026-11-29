import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { ASSET_DEPARTMENTS } from '../../utils/assetHelpers';
import {
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_TECHNICIANS,
  MAINTENANCE_TYPES,
} from '../../utils/maintenanceHelpers';

/**
 * Modal for creating a new Maintenance Request linked to an existing inventory asset.
 */
export default function MaintenanceCreateModal({ isOpen, onClose, assets, onSubmit }) {
  const [selectedFileName, setSelectedFileName] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      assetId: '',
      dept: '',
      type: 'Corrective',
      priority: 'Medium',
      reportedDate: '2026-11-25',
      scheduledDate: '2026-11-26',
      technician: 'Unassigned',
      reporter: '',
      estimatedCost: '',
      issue: '',
      notes: '',
    },
  });

  const watchedAssetId = watch('assetId');
  const selectedAsset = assets.find((a) => a.id === watchedAssetId) || null;

  useEffect(() => {
    if (isOpen) {
      reset({
        assetId: '',
        dept: '',
        type: 'Corrective',
        priority: 'Medium',
        reportedDate: '2026-11-25',
        scheduledDate: '2026-11-26',
        technician: 'Unassigned',
        reporter: '',
        estimatedCost: '',
        issue: '',
        notes: '',
      });
      setSelectedFileName('');
    }
  }, [isOpen, reset]);

  useEffect(() => {
    if (selectedAsset) {
      setValue('dept', selectedAsset.dept, { shouldValidate: true });
    }
  }, [selectedAsset, setValue]);

  const handleFormSubmit = (data) => {
    onSubmit({
      ...data,
      notes: data.notes?.trim() || 'Awaiting technician inspection.',
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="New Maintenance Request"
      subtitle="Log a preventive, corrective, or emergency service ticket."
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="maint-create-form"
            className="h-9 px-4 rounded-md bg-light-primary hover:bg-light-primary/90 text-light-on-primary font-label text-label-lg"
          >
            Submit Request
          </button>
        </>
      }
    >
      <form id="maint-create-form" onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="field-maint-asset"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Asset <span className="text-light-error">*</span>
            </label>
            <select
              id="field-maint-asset"
              {...register('assetId', { required: 'Please select an asset.' })}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            >
              <option value="">Select asset from inventory</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name} ({asset.id}) — {asset.dept}
                </option>
              ))}
            </select>
            {errors.assetId && (
              <p className="mt-1 font-body text-body-sm text-light-error">{errors.assetId.message}</p>
            )}

            {selectedAsset && (
              <div className="mt-2 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-title text-title-sm text-light-on-surface">
                    {selectedAsset.name} • <span className="font-mono text-mono-sm">{selectedAsset.id}</span>
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selectedAsset.category} • {selectedAsset.dept} • {selectedAsset.location}
                  </p>
                </div>
                <StatusBadge label={selectedAsset.status} />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="field-maint-dept"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Department <span className="text-light-error">*</span>
            </label>
            <select
              id="field-maint-dept"
              {...register('dept', { required: 'Please select a department.' })}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            >
              <option value="">Select department</option>
              {ASSET_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            {errors.dept && (
              <p className="mt-1 font-body text-body-sm text-light-error">{errors.dept.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="field-maint-type"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Maintenance Type
            </label>
            <select
              id="field-maint-type"
              {...register('type')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            >
              {MAINTENANCE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="field-maint-priority"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Priority
            </label>
            <select
              id="field-maint-priority"
              {...register('priority')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            >
              {MAINTENANCE_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="field-maint-technician"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Assign Technician
            </label>
            <select
              id="field-maint-technician"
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
              htmlFor="field-maint-date"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Reported Date <span className="text-light-error">*</span>
            </label>
            <input
              id="field-maint-date"
              type="date"
              {...register('reportedDate', { required: 'Reported date is required.' })}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
          </div>

          <div>
            <label
              htmlFor="field-maint-scheduled"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Scheduled Date
            </label>
            <input
              id="field-maint-scheduled"
              type="date"
              {...register('scheduledDate')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
          </div>

          <div>
            <label
              htmlFor="field-maint-reporter"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Reported By <span className="text-light-error">*</span>
            </label>
            <input
              id="field-maint-reporter"
              type="text"
              placeholder="e.g. Dr. Meera Iyer"
              {...register('reporter', {
                required: 'Enter reporter name.',
                minLength: { value: 2, message: 'Reporter name must be at least 2 characters.' },
              })}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
            {errors.reporter && (
              <p className="mt-1 font-body text-body-sm text-light-error">{errors.reporter.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="field-maint-est-cost"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Estimated Cost (₹)
            </label>
            <input
              id="field-maint-est-cost"
              type="number"
              min="0"
              placeholder="e.g. 2500"
              {...register('estimatedCost')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="field-maint-desc"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Issue Title / Problem Description <span className="text-light-error">*</span>
            </label>
            <textarea
              id="field-maint-desc"
              rows={2}
              placeholder="Describe the hardware malfunction or service needed..."
              {...register('issue', {
                required: 'Describe the issue.',
                minLength: { value: 5, message: 'Please provide at least 5 characters.' },
              })}
              className="w-full p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
            {errors.issue && (
              <p className="mt-1 font-body text-body-sm text-light-error">{errors.issue.message}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="field-maint-notes"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Initial Notes
            </label>
            <input
              id="field-maint-notes"
              type="text"
              placeholder="Optional instructions or room access details"
              {...register('notes')}
              className="w-full h-9 px-3 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-label text-label-md text-light-on-surface mb-1">
              Upload Photo (Optional)
            </label>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-light-outline bg-light-surface-container-low font-body text-body-sm text-light-on-surface-variant cursor-pointer hover:border-light-primary">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add_a_photo
              </span>
              <span>{selectedFileName || 'Attach fault image'}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => setSelectedFileName(e.target.files?.[0]?.name || '')}
              />
            </label>
          </div>
        </div>
      </form>
    </Modal>
  );
}
