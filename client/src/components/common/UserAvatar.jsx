import { useEffect, useState } from 'react';
import { User } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'w-7 h-7 text-[11px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-16 h-16 text-lg',
};

function getInitials(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function UserAvatar({ src, name, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const initials = getInitials(name);

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={name || 'User avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name ? `${name} default avatar` : 'Default user avatar'}
      className={`${sizeClass} rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initials || <User className={size === 'lg' ? 'w-7 h-7' : 'w-4 h-4'} />}
    </div>
  );
}
