import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Code2, Info, Layers, TriangleAlert } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileTabs } from '@/components/profile/ProfileTabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { Badge } from '@/components/common/badge';
import { DataNote } from '@/components/common/data-note';
import { ErrorState } from '@/components/common/error-state';
import { Skeleton } from '@/components/common/skeleton';
import { buttonVariants } from '@/components/common/button';
import { LanguageDonut } from '@/components/charts/LanguageDonut';
import { LanguageBar } from '@/components/charts/LanguageBar';
import { useLanguages } from '@/hooks/useGithub';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { cn, formatBytes, formatNumber, formatPercent, languageColor } from '@/lib/utils';
import type { LanguageStat } from '@/types/api';

function shareTable(
  title: string,
  description: string,
  stats: LanguageStat[],
  value: (stat: LanguageStat) => string,
  percent: (stat: LanguageStat) => number,
) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent>
        {stats.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
            No language data available for this view.
          </p>
        ) : (
          <ol className="space-y-3">
            {stats.slice(0, 12).map((stat, index) => (
              <li key={stat.language}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-4 shrink-0 text-right font-mono text-[10px] text-muted-foreground">
                      {index + 1}
                    </span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: languageColor(stat.language) }}
                    />
                    <span className="truncate font-medium">{stat.language}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{value(stat)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(2, percent(stat))}%`,
                      backgroundColor: languageColor(stat.language),
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export function Languages() {
  const { username = '' } = useParams<{ username: string }>();
  const { data, isLoading, isError, error, refetch } = useLanguages(username);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Languages" title={`@${username} languages`} backHref={`/u/${username}`} />
        <ProfileTabs username={username} />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ErrorState
          title={getApiStatusCode(error) === 404 ? 'GitHub user not found' : 'Could not load languages'}
          message={
            getApiStatusCode(error) === 404
              ? `No public GitHub account named “${username}” was found.`
              : getApiErrorMessage(error)
          }
          onRetry={() => void refetch()}
          backHref={`/u/${username}`}
        />
      </div>
    );
  }

  const { languages } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Languages"
        title={`@${username} language profile`}
        description="Byte shares from GitHub's language breakdown, shown next to the number of repositories that use each language. Both views answer different questions."
        backHref={`/u/${username}`}
        backLabel="Back to overview"
        actions={
          <Link
            to={`/u/${username}/repositories`}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Browse repositories <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <ProfileTabs username={username} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Analyzed bytes</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{formatBytes(languages.totalBytes)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            From {formatNumber(languages.repositoriesAnalyzed)} repositories
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Distinct languages</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{languages.diversity.distinctLanguages}</p>
          <p className="mt-1 text-xs text-muted-foreground">Found across analyzed repository bytes</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Primary language</p>
          <p className="mt-2 truncate text-2xl font-bold">{languages.primaryLanguage ?? 'Unknown'}</p>
          <p className="mt-1 text-xs text-muted-foreground">Largest byte share</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Diversity</p>
          <p className="mt-2 text-2xl font-bold">{languages.diversity.level}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Normalized entropy {languages.diversity.normalizedEntropy.toFixed(2)}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-primary" /> Byte distribution
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Top languages by total bytes in the sampled repositories.
            </p>
          </CardHeader>
          <CardContent>
            <LanguageDonut languages={languages.byBytes} height={260} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-accent" /> Byte share by language
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              The same data as a ranked bar chart. Percentages are shares of analyzed bytes.
            </p>
          </CardHeader>
          <CardContent>
            <LanguageBar languages={languages.byBytes} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {shareTable(
          'Share of bytes',
          'Answers: how much code (by size) is written in each language?',
          languages.byBytes,
          (stat) => `${formatPercent(stat.percentage)} · ${formatBytes(stat.bytes)}`,
          (stat) => stat.percentage,
        )}
        {shareTable(
          'Share of repositories',
          'Answers: in how many repositories does this language appear? A language can appear in many repos with a small byte share.',
          languages.byRepositoryCount,
          (stat) => `${stat.repositories} ${stat.repositories === 1 ? 'repo' : 'repos'} · ${formatPercent(stat.repositoryPercentage)}`,
          (stat) => stat.repositoryPercentage,
        )}
      </div>

      <DataNote title="Language analysis methodology">
        <p>{languages.methodologyNote}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="outline">
            {formatNumber(languages.repositoriesAnalyzed)} analyzed · {formatNumber(languages.repositoriesSkipped)} skipped
          </Badge>
          <Badge variant={languages.partial ? 'warning' : 'success'}>
            {languages.partial ? 'Partial data' : 'Complete sample'}
          </Badge>
        </div>
      </DataNote>

      {languages.warnings.length > 0 ? (
        <DataNote variant="warning" title="Some repositories were skipped">
          <ul className="list-inside list-disc space-y-1">
            {languages.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </DataNote>
      ) : null}

      <Card className="flex flex-wrap items-start gap-3 p-5 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-foreground">Byte share is not effort</p>
          <p className="mt-1 text-xs leading-relaxed">
            GitHub reports language bytes per repository, not lines of code or time spent. Generated files,
            vendored dependencies and notebooks can skew shares. An empty or skipped language response does not
            mean a repository has no code.
          </p>
        </div>
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      </Card>
    </div>
  );
}
