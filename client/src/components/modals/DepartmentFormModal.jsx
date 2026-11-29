import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useAppState } from '../../context/AppContext';
import Modal from '../common/Modal';

/**
 * Add / Edit Department modal with React Hook Form validation matching Stitch markup.
 */
export default function DepartmentFormModal({ isOpen, onClose, onSubmit, initialDept = null }) {
  const { users } = useAppState();
  const isEditing = Boolean(initialDept);

  const hodCandidates = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status !== 'Inactive' &&
          ['Super Admin', 'Department Admin', 'Faculty'].includes(u.role)
      ),
    [users]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      code: '',
      hod: '',
      status: 'Active',
      description: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      const existingHodId =
        initialDept?.hodId ||
        (typeof initialDept?.rawHod === 'object' ? initialDept.rawHod?._id : '') ||
        hodCandidates.find((u) => u.name === initialDept?.hod)?._id ||
        '';

      reset(
        initialDept
          ? {
              name: initialDept.name || '',
              code: initialDept.code || '',
              hod: existingHodId,
              status: initialDept.status || 'Active',
              description: initialDept.description || '',
            }
          : {
              name: '',
              code: '',
              hod: hodCandidates[0]?._id || '',
              status: 'Active',
              description: '',
            }
      );
    }
  }, [isOpen, initialDept, hodCandidates, reset]);

  const inputCls =
    'w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEditing ? `Edit Department (${initialDept.code})` : 'Add Department'}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="font-label text-label-md">Cancel</span>
          </button>
          <button
            type="submit"
            form="dept-form"
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 transition-opacity duration-state-change"
          >
            <span className="font-label text-label-md">
              {isEditing ? 'Save Changes' : 'Save Department'}
            </span>
          </button>
        </>
      }
    >
      <form
        id="dept-form"
        noValidate
        onSubmit={handleSubmit((data) =>
          onSubmit({
            ...data,
            name: data.name.trim(),
            code: data.code.trim().toUpperCase(),
            description: data.description.trim(),
          })
        )}
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="field-dept-name" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Department Name <span className="text-light-error">*</span>
            </label>
            <input
              id="field-dept-name"
              type="text"
              placeholder="e.g., Artificial Intelligence & Data Science"
              className={inputCls}
              {...register('name', {
                required: 'Please enter a valid department name.',
                minLength: { value: 3, message: 'Please enter a valid department name.' },
              })}
            />
            {errors.name ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-dept-code" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Department Code <span className="text-light-error">*</span>
            </label>
            <input
              id="field-dept-code"
              type="text"
              maxLength={10}
              placeholder="e.g., AIDS"
              className={`${inputCls} font-mono uppercase`}
              {...register('code', {
                required: 'Use 2–10 uppercase letters or numbers.',
                pattern: {
                  value: /^[A-Za-z0-9]{2,10}$/,
                  message: 'Use 2–10 uppercase letters or numbers.',
                },
              })}
            />
            {errors.code ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.code.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="field-dept-hod" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Head of Department <span className="text-light-error">*</span>
            </label>
            <select
              id="field-dept-hod"
              className={inputCls}
              {...register('hod')}
            >
              <option value="">Unassigned / Select HOD</option>
              {hodCandidates.map((u) => (
                <option key={u._id || u.id} value={u._id || u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
            {errors.hod ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.hod.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-dept-status" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Status
            </label>
            <select id="field-dept-status" className={inputCls} {...register('status')}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="field-dept-desc" className="block font-label text-label-md text-light-on-surface mb-1.5">
            Description <span className="text-light-error">*</span>
          </label>
          <textarea
            id="field-dept-desc"
            rows={3}
            placeholder="Brief overview of academic programs, labs, and asset scope..."
            className={inputCls}
            {...register('description', {
              required: 'Please enter a short description (at least 10 characters).',
              minLength: {
                value: 10,
                message: 'Please enter a short description (at least 10 characters).',
              },
            })}
          />
          {errors.description ? (
            <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
              {errors.description.message}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
