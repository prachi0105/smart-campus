/**
 * Empty state presentation for filtered or empty collections across modules.
 */
export default function EmptyState({
  icon = 'inbox',
  title = 'No records found',
  description = 'Try adjusting your search query or filters.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 bg-light-surface-container-low/60 rounded border border-dashed border-light-outline-variant">
      <div className="w-11 h-11 rounded-full bg-light-surface-container text-light-outline flex items-center justify-center mb-3">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {icon}
        </span>
      </div>
      <h4 className="font-title text-title-md text-light-on-surface">{title}</h4>
      <p className="font-body text-body-sm text-light-on-surface-variant max-w-sm mt-1">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-primary-container/30 transition-colors duration-state-change"
        >
          <span className="font-label text-label-md">{actionLabel}</span>
        </button>
      ) : null}
    </div>
  );
}
