import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAppState } from '../../context/AppContext';
import Modal from '../common/Modal';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  ASSET_STATUSES,
} from '../../utils/assetHelpers';

/**
 * Add / Edit Asset modal with full React Hook Form validation, auto-generated Asset ID,
 * and client-side asset image preview.
 */
export default function AssetFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialAsset = null,
  nextAssetId = 'AST-2042',
}) {
  const { departments } = useAppState();
  const isEditing = Boolean(initialAsset);
  const [imagePreview, setImagePreview] = useState({ name: '', url: '' });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      id: nextAssetId,
      name: '',
      category: '',
      brand: '',
      model: '',
      serial: '',
      purchaseDate: '2026-11-25',
      cost: '',
      warranty: '',
      dept: '',
      location: '',
      condition: 'New',
      status: 'Available',
      description: '',
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (initialAsset) {
        reset({
          id: initialAsset.id,
          name: initialAsset.name,
          category: initialAsset.category,
          brand: initialAsset.brand,
          model: initialAsset.model || '',
          serial: initialAsset.serial,
          purchaseDate: initialAsset.purchaseDate,
          cost: initialAsset.cost === '—' ? '' : initialAsset.cost,
          warranty: initialAsset.warranty === '—' ? '' : initialAsset.warranty,
          dept: initialAsset.dept,
          location: initialAsset.location,
          condition: initialAsset.condition,
          status: initialAsset.status,
          description: initialAsset.description,
        });
        setImagePreview({
          name: initialAsset.imageName || '',
          url: initialAsset.imageUrl || '',
        });
      } else {
        reset({
          id: nextAssetId,
          name: '',
          category: '',
          brand: '',
          model: '',
          serial: '',
          purchaseDate: '2026-11-25',
          cost: '',
          warranty: '',
          dept: '',
          location: '',
          condition: 'New',
          status: 'Available',
          description: '',
        });
        setImagePreview({ name: '', url: '' });
      }
    }
  }, [isOpen, initialAsset, nextAssetId, reset]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImagePreview({ name: file.name, url });
  };

  const inputCls =
    'w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={isEditing ? `Edit Asset (${initialAsset.id})` : 'Add New Asset'}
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
            form="asset-form"
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:opacity-95 transition-opacity duration-state-change"
          >
            <span className="font-label text-label-md">
              {isEditing ? 'Save Changes' : 'Save Asset'}
            </span>
          </button>
        </>
      }
    >
      <form
        id="asset-form"
        noValidate
        onSubmit={handleSubmit((data) =>
          onSubmit({
            ...data,
            name: data.name.trim(),
            brand: data.brand.trim(),
            model: data.model.trim(),
            serial: data.serial.trim().toUpperCase(),
            cost: data.cost.trim() || '',
            warranty: data.warranty || '',
            location: data.location.trim(),
            description: data.description.trim() || 'No additional notes.',
            imageName: imagePreview.name || 'No image attached',
            imageUrl: imagePreview.url || '',
          })
        )}
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="field-asset-name" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Asset Name <span className="text-light-error">*</span>
            </label>
            <input
              id="field-asset-name"
              type="text"
              placeholder="e.g., Dell Latitude Laptop"
              className={inputCls}
              {...register('name', {
                required: 'Please enter an asset name.',
                minLength: { value: 2, message: 'Please enter an asset name.' },
              })}
            />
            {errors.name ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-asset-id" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Asset ID (Auto)
            </label>
            <input
              id="field-asset-id"
              type="text"
              readOnly
              className="w-full px-3 py-2 rounded bg-light-surface-container border border-light-outline-variant text-body-sm font-mono text-light-on-surface-variant focus:outline-none"
              {...register('id')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="field-asset-category" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Category <span className="text-light-error">*</span>
            </label>
            <select
              id="field-asset-category"
              className={inputCls}
              {...register('category', { required: 'Please select a category.' })}
            >
              <option value="">Select category</option>
              {ASSET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.category ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.category.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-asset-brand" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Brand <span className="text-light-error">*</span>
            </label>
            <input
              id="field-asset-brand"
              type="text"
              placeholder="e.g., Dell"
              className={inputCls}
              {...register('brand', {
                required: 'Please enter brand.',
                minLength: { value: 2, message: 'Please enter brand.' },
              })}
            />
            {errors.brand ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.brand.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-asset-model" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Model <span className="text-light-error">*</span>
            </label>
            <input
              id="field-asset-model"
              type="text"
              placeholder="e.g., Latitude 5440"
              className={inputCls}
              {...register('model', {
                required: 'Please enter model.',
                minLength: { value: 2, message: 'Please enter model.' },
              })}
            />
            {errors.model ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.model.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-asset-serial" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Serial Number <span className="text-light-error">*</span>
            </label>
            <input
              id="field-asset-serial"
              type="text"
              placeholder="e.g., SN-DL54-9012"
              className={`${inputCls} font-mono uppercase`}
              {...register('serial', {
                required: 'Please enter a serial number.',
                minLength: { value: 3, message: 'Please enter a serial number.' },
              })}
            />
            {errors.serial ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.serial.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="field-asset-purchase-date" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Purchase Date <span className="text-light-error">*</span>
            </label>
            <input
              id="field-asset-purchase-date"
              type="date"
              className={inputCls}
              {...register('purchaseDate', { required: 'Please select a purchase date.' })}
            />
            {errors.purchaseDate ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.purchaseDate.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-asset-cost" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Purchase Cost
            </label>
            <input
              id="field-asset-cost"
              type="text"
              placeholder="e.g., ₹72,500"
              className={inputCls}
              {...register('cost')}
            />
          </div>

          <div>
            <label htmlFor="field-asset-warranty" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Warranty Expiry
            </label>
            <input
              id="field-asset-warranty"
              type="date"
              className={inputCls}
              {...register('warranty')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="field-asset-dept" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Department <span className="text-light-error">*</span>
            </label>
            <select
              id="field-asset-dept"
              className={inputCls}
              {...register('dept', { required: 'Please select a department.' })}
            >
              <option value="">Select dept</option>
              {departments.map((d) => (
                <option key={d._id || d.id || d.code} value={d.code}>
                  {d.code} — {d.name}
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
            <label htmlFor="field-asset-location" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Location <span className="text-light-error">*</span>
            </label>
            <input
              id="field-asset-location"
              type="text"
              placeholder="e.g., Lab 302"
              className={inputCls}
              {...register('location', {
                required: 'Please enter a campus location.',
                minLength: { value: 2, message: 'Please enter a campus location.' },
              })}
            />
            {errors.location ? (
              <p role="alert" className="mt-1 font-body text-body-sm text-light-error">
                {errors.location.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="field-asset-condition" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Condition
            </label>
            <select id="field-asset-condition" className={inputCls} {...register('condition')}>
              {ASSET_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="field-asset-status" className="block font-label text-label-md text-light-on-surface mb-1.5">
              Status
            </label>
            <select id="field-asset-status" className={inputCls} {...register('status')}>
              {ASSET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="field-asset-desc" className="block font-label text-label-md text-light-on-surface mb-1.5">
            Description
          </label>
          <textarea
            id="field-asset-desc"
            rows={2}
            placeholder="Hardware specifications, accessories included, or notes..."
            className={inputCls}
            {...register('description')}
          />
        </div>

        <div>
          <label htmlFor="field-asset-image" className="block font-label text-label-md text-light-on-surface mb-1.5">
            Upload Asset Image
          </label>
          <label
            htmlFor="field-asset-image"
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded border border-dashed border-light-outline-variant bg-light-surface-container-low hover:border-light-primary cursor-pointer transition-colors duration-state-change"
          >
            <span className="flex items-center gap-2 text-light-on-surface-variant min-w-0">
              <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                upload_file
              </span>
              <span className="font-body text-body-sm truncate">
                {imagePreview.name || 'Choose PNG or JPG photo (optional)'}
              </span>
            </span>
            <span className="font-label text-label-sm text-light-primary shrink-0">Browse</span>
            <input
              id="field-asset-image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="sr-only"
            />
          </label>

          {imagePreview.url ? (
            <div className="mt-2 flex items-center gap-3 p-2 rounded border border-light-outline-variant bg-light-surface-container-low">
              <img
                src={imagePreview.url}
                alt={imagePreview.name}
                className="w-12 h-12 rounded object-cover border border-light-outline-variant shrink-0"
              />
              <span className="font-mono text-mono-sm text-light-on-surface-variant truncate flex-1">
                {imagePreview.name}
              </span>
              <button
                type="button"
                onClick={() => setImagePreview({ name: '', url: '' })}
                className="font-label text-label-sm text-light-error hover:underline"
              >
                Remove
              </button>
            </div>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
