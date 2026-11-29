import Modal from './Modal';

/**
 * Reusable confirmation modal for destructive or sensitive actions.
 */
export default function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  isLoading = false,
}) {
  const confirmClasses =
    variant === 'danger'
      ? 'bg-light-error text-light-on-error hover:bg-light-error/90'
      : 'bg-light-primary text-light-on-primary hover:bg-light-primary/90';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change disabled:opacity-50"
          >
            <span className="font-label text-label-md">{cancelLabel}</span>
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`px-4 py-2 rounded transition-colors duration-state-change disabled:opacity-60 ${confirmClasses}`}
          >
            <span className="font-label text-label-md">
              {isLoading ? 'Processing...' : confirmLabel}
            </span>
          </button>
        </>
      }
    >
      <p className="font-body text-body-sm text-light-on-surface-variant">{message}</p>
    </Modal>
  );
}
