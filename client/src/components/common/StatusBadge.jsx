const TONE_MAP = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  info: 'bg-info-container text-on-info-container',
  primary: 'bg-light-primary-container text-light-on-primary-container',
  error: 'bg-light-error-container text-light-on-error-container',
  neutral: 'bg-light-secondary-container text-light-on-secondary-container',
};

const LABEL_TONE_DEFAULTS = {
  available: 'success',
  resolved: 'success',
  completed: 'success',
  active: 'success',
  online: 'success',
  good: 'success',
  excellent: 'success',
  assigned: 'primary',
  approved: 'primary',
  published: 'success',
  'in progress': 'warning',
  pending: 'warning',
  medium: 'warning',
  maintenance: 'warning',
  'under maintenance': 'warning',
  fair: 'warning',
  'needs repair': 'error',
  draft: 'neutral',
  expired: 'neutral',
  disabled: 'neutral',
  scheduled: 'info',
  normal: 'info',
  event: 'info',
  info: 'info',
  important: 'warning',
  high: 'error',
  urgent: 'error',
  critical: 'error',
  overdue: 'error',
  damaged: 'error',
  inactive: 'error',
  rejected: 'error',
  offline: 'error',
  low: 'neutral',
  retired: 'neutral',
  returned: 'neutral',
};

/**
 * Reusable pill badge reflecting Stitch semantic status and priority tokens.
 */
export default function StatusBadge({ label, tone, className = '' }) {
  const resolvedTone = tone || LABEL_TONE_DEFAULTS[String(label || '').toLowerCase()] || 'neutral';
  const classes = TONE_MAP[resolvedTone] || TONE_MAP.neutral;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full shrink-0 ${classes} ${className}`}
    >
      <span className="font-label text-label-sm whitespace-nowrap">{label}</span>
    </span>
  );
}
