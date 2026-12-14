import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { RepositoryFilters } from '@/types/api';
import { Select } from '@/components/common/select';
import { Input } from '@/components/common/input';
import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';

interface RepoFiltersProps {
  filters: RepositoryFilters;
  languages: string[];
  searchValue: string;
  total?: number;
  disabled?: boolean;
  onChange: (patch: Partial<RepositoryFilters>) => void;
  onSearchChange: (value: string) => void;
  onReset: () => void;
}

export function RepoFilters({
  filters,
  languages,
  searchValue,
  total,
  disabled,
  onChange,
  onSearchChange,
  onReset,
}: RepoFiltersProps) {
  const hasFilters =
    filters.language !== '' ||
    filters.type !== 'all' ||
    filters.archived !== 'all' ||
    filters.q !== '' ||
    filters.sort !== 'updated' ||
    filters.order !== 'desc';

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          Filter repositories
          {typeof total === 'number' ? (
            <span className="text-xs font-normal text-muted-foreground">({total} matching)</span>
          ) : null}
        </div>
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={onReset} disabled={disabled}>
            <X className="h-3.5 w-3.5" /> Reset filters
          </Button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search name, description or topic…"
            aria-label="Search repositories"
            className="pl-9"
            disabled={disabled}
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor="repo-sort">
            Sort by
          </label>
          <Select
            id="repo-sort"
            value={filters.sort}
            onChange={(event) => onChange({ sort: event.target.value as RepositoryFilters['sort'] })}
            disabled={disabled}
          >
            <option value="updated">Recently updated</option>
            <option value="stars">Most stars</option>
            <option value="forks">Most forks</option>
            <option value="created">Recently created</option>
            <option value="name">Name</option>
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor="repo-order">
            Order
          </label>
          <Select
            id="repo-order"
            value={filters.order}
            onChange={(event) => onChange({ order: event.target.value as RepositoryFilters['order'] })}
            disabled={disabled}
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor="repo-type">
            Repository type
          </label>
          <Select
            id="repo-type"
            value={filters.type}
            onChange={(event) => onChange({ type: event.target.value as RepositoryFilters['type'] })}
            disabled={disabled}
          >
            <option value="all">All repositories</option>
            <option value="sources">Original only</option>
            <option value="forks">Forks only</option>
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor="repo-archived">
            Archive status
          </label>
          <Select
            id="repo-archived"
            value={filters.archived}
            onChange={(event) => onChange({ archived: event.target.value as RepositoryFilters['archived'] })}
            disabled={disabled}
          >
            <option value="all">Active & archived</option>
            <option value="active">Active only</option>
            <option value="only">Archived only</option>
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor="repo-language">
            Language
          </label>
          <Select
            id="repo-language"
            value={filters.language}
            onChange={(event) => onChange({ language: event.target.value })}
            disabled={disabled}
          >
            <option value="">All languages</option>
            {languages.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground" htmlFor="repo-per-page">
            Per page
          </label>
          <Select
            id="repo-per-page"
            value={filters.perPage}
            onChange={(event) => onChange({ perPage: Number(event.target.value) })}
            disabled={disabled}
          >
            <option value={12}>12</option>
            <option value={24}>24</option>
            <option value={48}>48</option>
          </Select>
        </div>
      </div>
    </Card>
  );
}
