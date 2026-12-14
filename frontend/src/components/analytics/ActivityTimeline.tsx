import {
  Activity,
  CircleDot,
  GitCommitHorizontal,
  GitFork,
  GitPullRequest,
  PlusCircle,
  Rocket,
  Star,
} from 'lucide-react';
import type { EventView } from '@/types/api';
import { cn, relativeTime } from '@/lib/utils';

const categoryIcons = {
  push: GitCommitHorizontal,
  pull_request: GitPullRequest,
  issue: CircleDot,
  create: PlusCircle,
  watch: Star,
  fork: GitFork,
  release: Rocket,
  other: Activity,
} as const;

const categoryColors: Record<string, string> = {
  push: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  pull_request: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  issue: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  create: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  watch: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  fork: 'text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/20',
  release: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  other: 'text-muted-foreground bg-secondary border-border',
};

export function ActivityTimeline({
  events,
  limit = 8,
  emptyMessage = 'No recent public events are available.',
}: {
  events: EventView[];
  limit?: number;
  emptyMessage?: string;
}) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/70 px-5 py-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-border/70">
      {events.slice(0, limit).map((event) => {
        const Icon = categoryIcons[event.category as keyof typeof categoryIcons] ?? Activity;
        return (
          <li key={event.id} className="relative flex gap-3">
            <span
              className={cn(
                'z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                categoryColors[event.category] ?? categoryColors.other,
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 rounded-lg border border-border/60 bg-secondary/20 px-3 py-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <a
                  href={event.repoUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="truncate text-xs font-semibold hover:text-primary"
                >
                  {event.repo || 'GitHub'}
                </a>
                <time
                  className="shrink-0 text-[10px] text-muted-foreground"
                  dateTime={event.createdAt}
                  title={new Date(event.createdAt).toLocaleString()}
                >
                  {relativeTime(event.createdAt)}
                </time>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground" title={event.detail}>
                {event.detail}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
