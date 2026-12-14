import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface NavTabItem {
  to: string;
  label: string;
  end?: boolean;
}

export function NavTabs({ items, className }: { items: NavTabItem[]; className?: string }) {
  return (
    <nav
      className={cn('no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-border/70 bg-card/60 p-1', className)}
      aria-label="Profile sections"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground',
              isActive && 'bg-secondary text-foreground shadow-sm',
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
