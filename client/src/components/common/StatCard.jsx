const ICON_BG_TONES = {
  primary: 'bg-light-primary-container text-light-on-primary-container ring-1 ring-light-primary/15',
  success: 'bg-success-container text-on-success-container ring-1 ring-success/15',
  info: 'bg-info-container text-on-info-container ring-1 ring-info/15',
  warning: 'bg-warning-container text-on-warning-container ring-1 ring-warning/15',
  error: 'bg-light-error-container text-light-on-error-container ring-1 ring-light-error/15',
  neutral: 'bg-light-secondary-container text-light-on-secondary-container ring-1 ring-light-outline/15',
};

const SUB_TEXT_TONES = {
  success: 'bg-success-container/60 text-on-success-container',
  'on-success': 'bg-success-container/60 text-on-success-container',
  'on-warning': 'bg-warning-container/70 text-on-warning-container',
  error: 'bg-light-error-container/70 text-light-on-error-container',
  muted: 'bg-light-surface-container text-light-on-surface-variant',
  primary: 'bg-light-primary-container/70 text-light-on-primary-container',
};

const ACCENT_TOP_TONES = {
  primary: 'from-blue-500 to-indigo-500',
  success: 'from-emerald-500 to-green-600',
  info: 'from-sky-500 to-cyan-500',
  warning: 'from-amber-500 to-orange-500',
  error: 'from-rose-500 to-red-600',
  neutral: 'from-slate-400 to-slate-500',
};

/**
 * Reusable KPI StatCard matching the elevated card anatomy across Stitch modules.
 */
export default function StatCard({
  title,
  value,
  icon,
  iconTone = 'primary',
  metaText,
  metaIcon,
  metaTone = 'muted',
  onClick,
  className = '',
}) {
  const iconBox = ICON_BG_TONES[iconTone] || ICON_BG_TONES.primary;
  const metaColor = SUB_TEXT_TONES[metaTone] || SUB_TEXT_TONES.muted;
  const accentGrad = ACCENT_TOP_TONES[iconTone] || ACCENT_TOP_TONES.primary;
  const Tag = onClick ? 'button' : 'article';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group relative overflow-hidden h-full w-full text-left bg-light-surface-container-lowest border border-light-outline-variant/90 rounded-xl p-4 shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-light-primary/40 transition-all duration-200 ease-out flex flex-col justify-between gap-3 ${
        onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary' : ''
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${accentGrad} opacity-0 group-hover:opacity-100 transition-opacity duration-200`}
      />

      <div className="flex items-center justify-between gap-2 w-full">
        <span className="font-title text-title-sm text-light-on-surface-variant whitespace-nowrap truncate">
          {title}
        </span>
        {icon ? (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconBox}`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {icon}
            </span>
          </div>
        ) : null}
      </div>

      <div className="flex items-end justify-between gap-2 w-full">
        <p className="font-headline text-headline-lg text-light-on-surface tabular-nums tracking-tight">
          {value}
        </p>
        {metaText ? (
          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full shrink-0 ${metaColor}`}>
            {metaIcon ? (
              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                {metaIcon}
              </span>
            ) : null}
            <span className="font-label text-label-sm tabular-nums whitespace-nowrap">
              {metaText}
            </span>
          </div>
        ) : null}
      </div>
    </Tag>
  );
}
