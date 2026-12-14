import { useState } from 'react';
import { getInitials, cn } from '@/lib/utils';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  username?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-24 w-24 text-2xl',
};

export function UserAvatar({ src, name, username, size = 'md', className }: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const label = name || username || 'GitHub user';

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-gradient-to-br from-violet-600/30 to-blue-600/30 font-bold text-foreground',
        sizeClasses[size],
        className,
      )}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={`${label} avatar`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>{getInitials(name || username)}</span>
      )}
    </div>
  );
}
