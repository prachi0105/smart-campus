import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useAppState } from '../../context/AppContext';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

/**
 * New / Edit Asset Assignment modal with React Hook Form validation,
 * asset availability guard, and user/department selection.
 */
export default function AssignmentFormModal({
  isOpen,
  onClose,
  onSubmit,
  assets = [],
  activeAssetIds = new Set(),
  initialAssignment = null,
}) {
  const { users, departments } = useAppState();
  const isEditing = Boolean(initialAssignment);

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
      assignType: 'Faculty',
      userId: '',
      assignedTo: '',
      dept: '',
      assignedDate: '2026-11-25',
      expectedReturn: '',
      purpose: '',
      notes: '',
    },
  });

  const selectedAssetId = watch('assetId');
  const assignType = watch('assignType');
  const selectedUserId = watch('userId');

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || null;

  useEffect(() => {
    if (isOpen) {
      if (initialAssignment) {
        reset({
          assetId: initialAssignment.assetId,
          assignType: initialAssignment.assignType,
          userId: initialAssignment.userId,
          assignedTo: initialAssignment.assignedTo,
          dept: initialAssignment.dept,
          assignedDate: initialAssignment.assignedDate,
          expectedReturn: initialAssignment.expectedReturn,
          purpose: initialAssignment.purpose,
          notes: initialAssignment.notes,
        });
      } else {
        reset({
          assetId: '',
          assignType: 'Faculty',
          userId: '',
          assignedTo: '',
          dept: '',
          assignedDate: '2026-11-25',
          expectedReturn: '',
          purpose: '',
          notes: '',
        });
      }
    }
  }, [isOpen, initialAssignment, reset]);

  const handleUserPick = (uid) => {
    setValue('userId', uid, { shouldValidate: true });
    const found = users.find((u) => u._id === uid || u.id === uid);
    if (found) {
      setValue('assignedTo', found.name, { shouldValidate: true });
      const deptCode = found.rawDepartment?.code || found.department || departments[0]?.code || 'CSE';
      setValue('dept', deptCode, { shouldValidate: true });
    }
  };

  const isAssetBlocked = (asset) => {
    if (!asset) return false;
    if (isEditing && asset.id === initialAssignment.assetId) return false;
    return activeAssetIds.has(asset.id) || asset.status === 'Under Maintenance' || asset.status === 'Retired';
  };

  const inputCls =
    'w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-primary';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={isEditing ? `Edit Assignment (${initialAssignment.id})` : 'New Asset Assignment'}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            <span className="font-label text-label-md">Cancel</span>
          </button>
          <button
            type="submit"
            form="assign-form"
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 transition-opacity"
          >
            <span className="font-label text-label-md">
              {isEditing ? 'Save Changes' : 'Confirm Assignment'}
            </span>
          </button>
        </>
      }
    >
      <form
        id="assign-form"
        noValidate
        onSubmit={handleSubmit((data) => {
          const asset = assets.find((a) => a.id === data.assetId);
          onSubmit({
            ...data,
            assetName: asset?.name || initialAssignment?.assetName || '',
          });
        })}
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="field-assign-asset" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Select Asset <span className="text-light-error">*</span>
            </label>
            <select
              id="field-assign-asset"
              disabled={isEditing}
              className={inputCls}
              {...register('assetId', {
                required: 'Please select an asset.',
                validate: (val) => {
                  const found = assets.find((a) => a.id === val);
                  if (!found) return 'Please select a valid asset.';
                  if (isAssetBlocked(found)) {
                    return `${found.id} is currently ${
                      activeAssetIds.has(found.id) ? 'already assigned' : found.status
                    } and cannot be assigned.`;
                  }
                  return true;
                },
              })}
            >
              <option value="">Select available asset</option>
              {assets.map((a) => {
                const blocked = isAssetBlocked(a);
                const statusNote = activeAssetIds.has(a.id) ? 'Assigned' : a.status;
                return (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.id}) — {statusNote}
                  </option>
                );
              })}
            </select>
            {errors.assetId ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.assetId.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-assign-asset-id" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Asset ID
            </label>
            <input
              id="field-assign-asset-id"
              type="text"
              readOnly
              value={selectedAsset?.id || ''}
              placeholder="Auto"
              className="w-full px-3 py-2 rounded bg-light-surface-container border border-light-outline-variant text-body-sm font-mono text-light-on-surface-variant focus:outline-none"
            />
          </div>
        </div>

        {/* Selected Asset Summary Card */}
        {selectedAsset ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant text-body-sm">
            <div>
              <p className="font-label text-label-sm text-light-outline">Category</p>
              <p className="font-body text-light-on-surface mt-0.5">{selectedAsset.category}</p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline">Department</p>
              <p className="font-body text-light-on-surface mt-0.5">{selectedAsset.dept}</p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline">Location</p>
              <p className="font-body text-light-on-surface mt-0.5">{selectedAsset.location}</p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-outline">Availability</p>
              <div className="mt-0.5">
                <StatusBadge
                  label={
                    activeAssetIds.has(selectedAsset.id) &&
                    (!isEditing || selectedAsset.id !== initialAssignment.assetId)
                      ? 'Assigned'
                      : selectedAsset.status
                  }
                />
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="field-assign-type" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Assign To <span className="text-light-error">*</span>
            </label>
            <select id="field-assign-type" className={inputCls} {...register('assignType')}>
              <option value="Faculty">Faculty</option>
              <option value="Student">Student</option>
              <option value="Department">Department</option>
            </select>
          </div>

          {assignType === 'Department' ? (
            <>
              <div>
                <label htmlFor="field-assign-user" className="block font-label text-label-md text-light-on-surface mb-1.5">
                  Department / Lab Name <span className="text-light-error">*</span>
                </label>
                <input
                  id="field-assign-user"
                  type="text"
                  placeholder="e.g., ECE Seminar Hall"
                  className={inputCls}
                  {...register('assignedTo', { required: 'Please enter assignee name.' })}
                />
                {errors.assignedTo ? (
                  <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                    {errors.assignedTo.message}
                  </p>
                ) : null}
              </div>
              <div>
                <label htmlFor="field-assign-userid" className="block font-label text-label-md text-light-on-surface mb-1.5">
                  Dept ID <span className="text-light-error">*</span>
                </label>
                <input
                  id="field-assign-userid"
                  type="text"
                  placeholder="e.g., DEPT-03"
                  className={`${inputCls} font-mono`}
                  {...register('userId', { required: 'Please enter a user or dept ID.' })}
                />
                {errors.userId ? (
                  <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                    {errors.userId.message}
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="field-assign-user-select" className="block font-label text-label-md text-light-on-surface mb-1.5">
                  Campus User <span className="text-light-error">*</span>
                </label>
                <select
                  id="field-assign-user-select"
                  value={selectedUserId}
                  onChange={(e) => handleUserPick(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select user</option>
                  {users
                    .filter((u) => u.status !== 'Inactive')
                    .map((u) => (
                      <option key={u._id || u.id} value={u._id || u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                </select>
                <input
                  type="hidden"
                  {...register('assignedTo', { required: 'Please select a campus user.' })}
                />
                {errors.assignedTo ? (
                  <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                    {errors.assignedTo.message}
                  </p>
                ) : null}
              </div>
              <div>
                <label htmlFor="field-assign-userid" className="block font-label text-label-md text-light-on-surface mb-1.5">
                  User ID <span className="text-light-error">*</span>
                </label>
                <input
                  id="field-assign-userid"
                  type="text"
                  readOnly
                  placeholder="Auto"
                  className="w-full px-3 py-2 rounded bg-light-surface-container border border-light-outline-variant text-body-sm font-mono text-light-on-surface-variant focus:outline-none"
                  {...register('userId', { required: 'User ID is required.' })}
                />
                {errors.userId ? (
                  <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                    {errors.userId.message}
                  </p>
                ) : null}
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="field-assign-dept" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Department <span className="text-light-error">*</span>
            </label>
            <select
              id="field-assign-dept"
              className={inputCls}
              {...register('dept', { required: 'Please select a department.' })}
            >
              <option value="">Select dept</option>
              {departments.map((d) => (
                <option key={d._id || d.id} value={d.code}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
            {errors.dept ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.dept.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-assign-date" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Assignment Date <span className="text-light-error">*</span>
            </label>
            <input
              id="field-assign-date"
              type="date"
              className={inputCls}
              {...register('assignedDate', { required: 'Assignment date is required.' })}
            />
          </div>

          <div>
            <label htmlFor="field-assign-return" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Expected Return Date <span className="text-light-error">*</span>
            </label>
            <input
              id="field-assign-return"
              type="date"
              className={inputCls}
              {...register('expectedReturn', { required: 'Expected return date is required.' })}
            />
            {errors.expectedReturn ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.expectedReturn.message}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="field-assign-purpose" className="block font-label text-label-md text-light-on-surface mb-1.5">
            Purpose <span className="text-light-error">*</span>
          </label>
          <input
            id="field-assign-purpose"
            type="text"
            placeholder="e.g., AI & ML Lab Practical Sessions"
            className={inputCls}
            {...register('purpose', {
              required: 'Please enter the assignment purpose.',
              minLength: { value: 3, message: 'Please enter the assignment purpose.' },
            })}
          />
          {errors.purpose ? (
            <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
              {errors.purpose.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="field-assign-notes" className="block font-label text-label-md text-light-on-surface mb-1.5">
            Notes
          </label>
          <textarea
            id="field-assign-notes"
            rows={2}
            placeholder="Charger, carrying case, or handover remarks..."
            className={inputCls}
            {...register('notes')}
          />
        </div>
      </form>
    </Modal>
  );
}
