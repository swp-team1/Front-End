import { cn } from '@/shared/utils/cn';

interface UserAvatarProps {
  fullName: string;
  colorClass?: string;
  size?: 'sm' | 'md';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  fullName,
  colorClass = 'bg-emerald-100 text-emerald-700',
  size = 'md',
}: UserAvatarProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white',
        size === 'sm' ? 'h-8 w-8 text-xs' : 'h-9 w-9 text-xs',
        colorClass,
      )}
    >
      {getInitials(fullName)}
    </div>
  );
}
