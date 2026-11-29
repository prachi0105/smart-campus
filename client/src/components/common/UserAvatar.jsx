import { useEffect, useState } from 'react';

/**
 * Renders the user's uploaded avatar image, or falls back to a circular
 * badge displaying the capital first letter of their name.
 */
export default function UserAvatar({
  name = '',
  avatarUrl = '',
  sizeClass = 'w-9 h-9',
  textClass = 'text-title-sm',
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const initial = (String(name || '').trim().charAt(0) || 'U').toUpperCase();

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={name || 'User avatar'}
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover border border-light-outline-variant shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || 'User avatar'}
      className={`${sizeClass} rounded-full bg-light-primary-container text-light-on-primary-container border border-light-outline-variant flex items-center justify-center font-title ${textClass} shrink-0 select-none ${className}`}
    >
      {initial}
    </div>
  );
}
