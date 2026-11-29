import EmptyState from '../common/EmptyState';
import LoadingSpinner from '../common/LoadingSpinner';

/**
 * Reusable interactive data table matching Stitch's bordered header and row typography.
 */
export default function DataTable({
  columns = [],
  rows = [],
  rowKey = (row, idx) => row.id || row._id || idx,
  minWidthClass = 'min-w-[680px]',
  onRowClick,
  isLoading = false,
  emptyState,
}) {
  if (isLoading) {
    return (
      <div className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest">
        <LoadingSpinner />
      </div>
    );
  }

  if (!rows.length) {
    return (
      <EmptyState
        icon={emptyState?.icon || 'table_rows'}
        title={emptyState?.title || 'No records to display'}
        description={emptyState?.description || 'Try adjusting your search or filter criteria.'}
        actionLabel={emptyState?.actionLabel}
        onAction={emptyState?.onAction}
      />
    );
  }

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-light-outline-variant/90 bg-light-surface-container-lowest">
      <table className={`w-full ${minWidthClass} text-left border-collapse`}>
        <thead className="bg-light-surface-container-low/90 border-b border-light-outline-variant">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-3.5 py-2.5 text-light-on-surface-variant uppercase tracking-wider whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : ''
                } ${col.headerClassName || ''}`}
              >
                <span className="font-label text-label-sm">{col.label}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-light-outline-variant">
          {rows.map((row, rowIndex) => (
            <tr
              key={rowKey(row, rowIndex)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change ${
                onRowClick ? 'cursor-pointer' : ''
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3.5 py-3 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.cellClassName || ''}`}
                >
                  {col.render ? col.render(row, rowIndex) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
