/**
 * Reusable search input matching Stitch surface, outline, and focus tokens.
 */
export default function SearchBar({
  id,
  inputRef,
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  shortcutHint,
  className = '',
  inputClassName = '',
}) {
  return (
    <div className={`relative ${className}`}>
      <span
        className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      >
        search
      </span>
      <input
        ref={inputRef}
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className={`w-full pl-9 ${shortcutHint && !value ? 'pr-12' : 'pr-3'} py-2 rounded-lg bg-light-surface-container-low/90 border border-light-outline-variant text-body-sm font-body text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary transition-all duration-state-change ${inputClassName}`}
      />
      {shortcutHint && !value ? (
        <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-[10px] text-light-outline absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
          {shortcutHint}
        </kbd>
      ) : null}
    </div>
  );
}
