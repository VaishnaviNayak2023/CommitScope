import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { FolderGit2, SearchX } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileTabs } from '@/components/profile/ProfileTabs';
import { RepoCard } from '@/components/repositories/RepoCard';
import { RepoFilters } from '@/components/repositories/RepoFilters';
import { Card } from '@/components/common/card';
import { Skeleton } from '@/components/common/skeleton';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { Pagination } from '@/components/common/pagination';
import { Button, buttonVariants } from '@/components/common/button';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRepositories } from '@/hooks/useGithub';
import { getApiErrorMessage } from '@/services/api';
import { cn, formatNumber } from '@/lib/utils';
import type { ArchivedFilter, RepositoryFilters, RepositorySort, RepositoryType } from '@/types/api';

const SORTS: RepositorySort[] = ['stars', 'forks', 'updated', 'created', 'name'];
const TYPES: RepositoryType[] = ['all', 'sources', 'forks'];
const ARCHIVED: ArchivedFilter[] = ['all', 'active', 'only'];
const PER_PAGES = [12, 24, 48];

function parseFilters(params: URLSearchParams): RepositoryFilters {
  const page = Number(params.get('page'));
  const perPage = Number(params.get('perPage'));
  const sort = params.get('sort') as RepositorySort | null;
  const type = params.get('type') as RepositoryType | null;
  const archived = params.get('archived') as ArchivedFilter | null;
  const order = params.get('order');

  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    perPage: PER_PAGES.includes(perPage) ? perPage : 12,
    sort: sort && SORTS.includes(sort) ? sort : 'updated',
    order: order === 'asc' ? 'asc' : 'desc',
    language: params.get('language') ?? '',
    type: type && TYPES.includes(type) ? type : 'all',
    archived: archived && ARCHIVED.includes(archived) ? archived : 'all',
    q: params.get('q') ?? '',
  };
}

export function Repositories() {
  const { username = '' } = useParams<{ username: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const [searchValue, setSearchValue] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(searchValue, 350);

  const { data, isLoading, isError, error, refetch, isFetching } = useRepositories(username, filters);

  const update = (patch: Partial<RepositoryFilters>) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        const merged: RepositoryFilters = { ...parseFilters(previous), ...patch };
        if (!('page' in patch)) merged.page = 1;

        if (merged.page > 1) next.set('page', String(merged.page));
        else next.delete('page');
        if (merged.perPage !== 12) next.set('perPage', String(merged.perPage));
        else next.delete('perPage');
        if (merged.sort !== 'updated') next.set('sort', merged.sort);
        else next.delete('sort');
        if (merged.order !== 'desc') next.set('order', merged.order);
        else next.delete('order');
        if (merged.type !== 'all') next.set('type', merged.type);
        else next.delete('type');
        if (merged.archived !== 'all') next.set('archived', merged.archived);
        else next.delete('archived');
        if (merged.language) next.set('language', merged.language);
        else next.delete('language');
        if (merged.q) next.set('q', merged.q);
        else next.delete('q');

        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if (debouncedSearch.trim() !== filters.q) {
      update({ q: debouncedSearch.trim(), page: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const reset = () => {
    setSearchValue('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const languages = data?.filters.languages ?? [];
  const total = data?.meta.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Repositories"
        title={`@${username} repositories`}
        description="Search, filter and sort public repositories. Counts reflect the analysis window of up to 300 recently updated repositories."
        backHref={`/u/${username}`}
        backLabel="Back to overview"
      />

      <ProfileTabs username={username} />

      <RepoFilters
        filters={filters}
        languages={languages}
        searchValue={searchValue}
        total={data?.meta.total}
        disabled={isFetching}
        onChange={update}
        onSearchChange={setSearchValue}
        onReset={reset}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-56" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Could not load repositories"
          message={getApiErrorMessage(error)}
          onRetry={() => void refetch()}
          backHref={`/u/${username}`}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No repositories match these filters"
          description="Try clearing the search text or selecting a different language, type or archive status."
          action={
            <Button variant="outline" size="sm" onClick={reset}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <p>
              Showing {formatNumber(data?.repositories.length ?? 0)} of {formatNumber(total)} matching
              repositories
              {isFetching ? ' · updating…' : ''}
            </p>
            <p>
              Page {data?.meta.page} of {data?.meta.totalPages}
            </p>
          </div>

          <div className={cn('grid gap-4 md:grid-cols-2 xl:grid-cols-3', isFetching && 'opacity-70')}>
            {data?.repositories.map((repo) => (
              <RepoCard key={repo.id} repo={repo} />
            ))}
          </div>

          <div className="flex flex-col items-center gap-3 pt-2">
            <Pagination
              page={data?.meta.page ?? 1}
              totalPages={data?.meta.totalPages ?? 1}
              onPageChange={(page) => update({ page })}
              disabled={isFetching}
            />
            <p className="text-[11px] text-muted-foreground">
              {formatNumber(total)} repositories match. Sorted by {filters.sort} ({filters.order}).
            </p>
          </div>
        </>
      )}

      {data?.meta.repositoriesTruncated ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <FolderGit2 className="h-4 w-4 text-warning" />
            Only the 300 most recently updated public repositories are analyzed. Newer repositories beyond this
            window may not appear.
          </span>
          <a
            href={`https://github.com/${username}?tab=repositories`}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
          >
            View on GitHub
          </a>
        </Card>
      ) : null}
    </div>
  );
}
