/**
 * Reusable table pagination bar matching the Stitch directory footer design.
 */
export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  itemLabel = 'records',
  onPageChange,
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(totalItems, currentPage * pageSize);

  const pages = [];
  for (let i = 1; i <= safeTotalPages; i += 1) {
    if (i === 1 || i === safeTotalPages || Math.abs(i - currentPage) <= 1) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
        Showing {start}–{end} of {totalItems} {itemLabel}
      </p>
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => onPageChange?.(currentPage - 1)}
          disabled={currentPage <= 1}
          className="px-3 py-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed transition-colors duration-state-change"
        >
          <span className="font-label text-label-md">Previous</span>
        </button>

        {pages.map((p, idx) =>
          p === '...' ? (
            <span key={`ellipsis-${idx}`} className="px-2 text-body-sm text-light-outline">
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange?.(p)}
              aria-current={p === currentPage ? 'page' : undefined}
              className={`px-3 py-1.5 rounded tabular-nums transition-colors duration-state-change ${
                p === currentPage
                  ? 'bg-light-primary text-light-on-primary'
                  : 'border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span className="font-label text-label-md">{p}</span>
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange?.(currentPage + 1)}
          disabled={currentPage >= safeTotalPages}
          className="px-3 py-1.5 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-45 disabled:cursor-not-allowed transition-colors duration-state-change"
        >
          <span className="font-label text-label-md">Next</span>
        </button>
      </div>
    </div>
  );
}
