/**
 * Reusable labeled or compact select filter matching Stitch form controls.
 */
export default function FilterDropdown({
  id,
  label,
  value,
  onChange,
  options = [],
  allLabel = 'All',
  includeAllOption = true,
  className = '',
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label ? (
        <label htmlFor={id} className="font-label text-label-sm text-light-on-surface-variant">
          {label}
        </label>
      ) : null}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        aria-label={label || allLabel}
        className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm font-body text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary"
      >
        {includeAllOption ? <option value="all">{allLabel}</option> : null}
        {options.map((opt) => {
          const itemValue = typeof opt === 'string' ? opt : opt.value;
          const itemLabel = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={itemValue} value={itemValue}>
              {itemLabel}
            </option>
          );
        })}
      </select>
    </div>
  );
}
