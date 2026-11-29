import { useToast } from '../../context/ToastContext';

const VARIANT_STYLES = {
  success: {
    container: 'bg-success-container text-on-success-container border-success/20',
    icon: 'check_circle',
    closeHover: 'hover:bg-on-success-container/10',
  },
  error: {
    container: 'bg-light-error-container text-light-on-error-container border-light-error/25',
    icon: 'error',
    closeHover: 'hover:bg-light-on-error-container/10',
  },
  warning: {
    container: 'bg-warning-container text-on-warning-container border-warning/25',
    icon: 'warning',
    closeHover: 'hover:bg-on-warning-container/10',
  },
  info: {
    container: 'bg-info-container text-on-info-container border-info/25',
    icon: 'info',
    closeHover: 'hover:bg-on-info-container/10',
  },
};

/**
 * Floating stack of accessible toast banners matching Stitch semantic alert tokens.
 */
export default function ToastNotifications() {
  const { toasts, removeToast } = useToast();

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.type] || VARIANT_STYLES.info;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-md border shadow-md transition-all duration-surface-enter ease-surface-enter ${style.container}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                {style.icon}
              </span>
              <div className="min-w-0">
                {toast.title ? (
                  <p className="font-title text-title-sm leading-tight truncate">{toast.title}</p>
                ) : null}
                <p className="font-body text-body-sm leading-snug">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className={`p-1 rounded shrink-0 transition-colors duration-state-change ${style.closeHover}`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
