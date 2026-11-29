import { useEffect } from 'react';

const MAX_WIDTH_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-3xl',
};

/**
 * Accessible modal dialog aligned with Stitch modal headers, surfaces, and backdrop.
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthClass = MAX_WIDTH_MAP[size] || MAX_WIDTH_MAP.md;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-scrim/50"
    >
      <div
        className={`w-full ${widthClass} rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl overflow-hidden flex flex-col max-h-[90vh]`}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-light-outline-variant bg-light-surface-container-low shrink-0">
          <div className="min-w-0">
            <h2 id="modal-heading" className="font-title text-title-md text-light-on-surface truncate">
              {title}
            </h2>
            {subtitle ? (
              <p className="font-body text-body-sm text-light-on-surface-variant truncate mt-0.5">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container transition-colors duration-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">{children}</div>

        {footer ? (
          <div className="px-5 py-3.5 border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
