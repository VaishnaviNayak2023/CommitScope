import { CircleDot, Clock3, ExternalLink, GitFork, Star } from 'lucide-react';
import type { RepositoryView } from '@/types/api';
import { Badge } from '@/components/common/badge';
import { Card } from '@/components/common/card';
import { cn, formatDate, formatNumber, languageColor, relativeTime } from '@/lib/utils';

export function RepoCard({
  repo,
  className,
}: {
  repo: RepositoryView;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'group flex h-full flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-glow',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <a
            href={repo.htmlUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-foreground hover:text-primary"
          >
            <span className="truncate">{repo.name}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
          </a>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{repo.owner.login}</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          {repo.fork ? <Badge variant="secondary">Fork</Badge> : null}
          {repo.archived ? <Badge variant="warning">Archived</Badge> : null}
        </div>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-muted-foreground">
        {repo.description || <span className="italic text-muted-foreground">No description provided.</span>}
      </p>

      {repo.language ? (
        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: languageColor(repo.language) }}
            aria-hidden="true"
          />
          {repo.language}
        </div>
      ) : (
        <div className="mt-3 text-xs text-muted-foreground">No primary language</div>
      )}

      {repo.topics.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1">
          {repo.topics.slice(0, 3).map((topic) => (
            <Badge key={topic} variant="outline" className="text-[10px] font-normal">
              {topic}
            </Badge>
          ))}
          {repo.topics.length > 3 ? (
            <span className="text-[10px] text-muted-foreground">+{repo.topics.length - 3}</span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1" title={`${formatNumber(repo.stars)} stars`}>
          <Star className="h-3.5 w-3.5" /> {formatNumber(repo.stars)}
        </span>
        <span className="flex items-center gap-1" title={`${formatNumber(repo.forks)} forks`}>
          <GitFork className="h-3.5 w-3.5" /> {formatNumber(repo.forks)}
        </span>
        <span className="flex items-center gap-1" title={`${formatNumber(repo.openIssues)} open issues`}>
          <CircleDot className="h-3.5 w-3.5" /> {formatNumber(repo.openIssues)}
        </span>
        <span
          className="ml-auto flex items-center gap-1"
          title={`Last push: ${formatDate(repo.pushedAt ?? repo.updatedAt)}`}
        >
          <Clock3 className="h-3.5 w-3.5" /> {relativeTime(repo.pushedAt ?? repo.updatedAt)}
        </span>
      </div>
    </Card>
  );
}
