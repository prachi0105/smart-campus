/**
 * Clean centered or inline loading spinner styled with Stitch surface tokens.
 */
export default function LoadingSpinner({ label = 'Loading data...', size = 'md', fullHeight = false }) {
  const spinnerSize = size === 'sm' ? 'w-5 h-5 border-2' : size === 'lg' ? 'w-10 h-10 border-[3px]' : 'w-7 h-7 border-2';

  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center gap-2.5 p-6 ${fullHeight ? 'min-h-[260px]' : ''}`}
    >
      <div
        className={`${spinnerSize} rounded-full border-light-outline-variant border-t-light-primary animate-spin`}
        aria-hidden="true"
      />
      {label ? (
        <span className="font-body text-body-sm text-light-on-surface-variant">{label}</span>
      ) : null}
    </div>
  );
}
