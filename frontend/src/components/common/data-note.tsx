import { Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DataNoteProps {
  title?: string;
  children: React.ReactNode;
  variant?: 'info' | 'warning';
  className?: string;
}

export function DataNote({ title, children, variant = 'info', className }: DataNoteProps) {
  const Icon = variant === 'warning' ? TriangleAlert : Info;
  return (
    <div
      className={cn(
        'flex gap-3 rounded-xl border p-4 text-sm leading-relaxed',
        variant === 'warning'
          ? 'border-warning/25 bg-warning/5 text-muted-foreground'
          : 'border-border/70 bg-secondary/30 text-muted-foreground',
        className,
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          variant === 'warning' ? 'text-warning' : 'text-accent',
        )}
        aria-hidden="true"
      />
      <div>
        {title ? <p className="mb-1 font-semibold text-foreground">{title}</p> : null}
        <div className="space-y-1.5">{children}</div>
      </div>
    </div>
  );
}
