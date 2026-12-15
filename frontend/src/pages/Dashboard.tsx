import { useParams, Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookMarked,
  Code2,
  FolderGit2,
  GitFork,
  Gauge,
  GitPullRequest,
  Layers,
  Star,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileOverviewCard } from '@/components/profile/ProfileOverviewCard';
import { ProfileTabs } from '@/components/profile/ProfileTabs';
import { SaveProfileButton } from '@/components/profile/SaveProfileButton';
import { ReportActions } from '@/components/profile/ReportActions';
import { DashboardSkeleton } from '@/components/profile/DashboardSkeleton';
import { StatCard } from '@/components/common/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { Badge } from '@/components/common/badge';
import { Button, buttonVariants } from '@/components/common/button';
import { ErrorState } from '@/components/common/error-state';
import { DataNote } from '@/components/common/data-note';
import { SectionHeading } from '@/components/common/section-heading';
import { InsightsList } from '@/components/analytics/InsightsList';
import { ScorePanel } from '@/components/analytics/ScorePanel';
import { ActivityTimeline } from '@/components/analytics/ActivityTimeline';
import { RepoCard } from '@/components/repositories/RepoCard';
import { LanguageDonut } from '@/components/charts/LanguageDonut';
import { ActivityChart } from '@/components/charts/ActivityChart';
import { useDashboard } from '@/hooks/useGithub';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { cn, formatNumber, formatPercent, relativeTime } from '@/lib/utils';

export function Dashboard() {
  const { username = '' } = useParams<{ username: string }>();
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard(username);

  if (isLoading) return <DashboardSkeleton />;

  if (isError || !data) {
    const status = getApiStatusCode(error);
    const notFound = status === 404;
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ErrorState
          title={notFound ? 'GitHub user not found' : 'Could not analyze this profile'}
          message={
            notFound
              ? `We could not find a public GitHub account named “${username}”. Check the spelling and try again.`
              : getApiErrorMessage(error)
          }
          onRetry={() => void refetch()}
          backHref="/"
        />
      </div>
    );
  }

  const {
    profile,
    statistics,
    score,
    insights,
    languages,
    activity,
    contributions,
    topRepositories,
    recentRepositories,
  } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Profile analysis"
        title={
          <span className="flex flex-wrap items-center gap-3">
            {profile.name || profile.login}
            <Badge variant="outline" className="text-xs font-normal">
              @{profile.login}
            </Badge>
          </span>
        }
        description={
          <>
            Live public GitHub data, aggregated once and analyzed across repositories, languages and recent
            activity. Generated {relativeTime(data.generatedAt)}.
          </>
        }
        actions={
          <>
            <SaveProfileButton username={profile.login} />
            <ReportActions username={profile.login} />
          </>
        }
      />

      <ProfileTabs username={profile.login} />

      <ProfileOverviewCard
        profile={profile}
        actions={
          <span className="text-xs text-muted-foreground">
            {isFetching ? 'Refreshing live data…' : 'Data source: GitHub REST API'}
          </span>
        }
      />

      {data.meta.languageWarnings.length > 0 || data.meta.eventWarning || data.meta.repositoriesTruncated ? (
        <div className="grid gap-3">
          {data.meta.repositoriesTruncated ? (
            <DataNote variant="warning" title="Repository window">
              GitHub returned more repositories than the analysis window. Repository totals reflect up to the
              300 most recently updated public repositories.
            </DataNote>
          ) : null}
          {data.meta.languageWarnings.length > 0 ? (
            <DataNote variant="warning" title="Partial language data">
              {data.meta.languageWarnings.slice(0, 3).join(' ')}
            </DataNote>
          ) : null}
          {data.meta.eventWarning ? (
            <DataNote variant="warning" title="Recent activity unavailable">
              {data.meta.eventWarning}
            </DataNote>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total stars"
          value={formatNumber(statistics.totalStars)}
          hint={`Across ${formatNumber(statistics.total)} public repositories`}
          icon={Star}
          tone="warning"
        />
        <StatCard
          label="Original repositories"
          value={formatNumber(statistics.originals)}
          hint={`${formatNumber(statistics.forks)} forks · ${formatNumber(statistics.archived)} archived`}
          icon={FolderGit2}
          tone="accent"
        />
        <StatCard
          label="Followers"
          value={formatNumber(statistics.followers)}
          hint={`Following ${formatNumber(statistics.following)} · ${formatNumber(statistics.publicRepos)} public repos`}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="Active repos (30d)"
          value={formatNumber(statistics.activeLast30Days)}
          hint={`${formatPercent(statistics.originalActiveRatio, 0)} of originals pushed recently`}
          icon={Activity}
          tone="default"
        />
      </div>

      {contributions ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2">
              <GitPullRequest className="h-4 w-4 text-primary" /> GraphQL contributions ({contributions.period})
            </CardTitle>
            <Badge variant={contributions.available ? 'success' : 'secondary'}>
              {contributions.available ? 'Available' : 'Unavailable'}
            </Badge>
          </CardHeader>
          <CardContent>
            {contributions.available ? (
              <div className="space-y-4">
                <dl className="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Commits', contributions.totalCommitContributions],
                    ['Issues', contributions.totalIssueContributions],
                    ['Pull requests', contributions.totalPullRequestContributions],
                    ['PR reviews', contributions.totalPullRequestReviewContributions],
                    ['Calendar total', contributions.calendarTotalContributions],
                    ['Active days', contributions.calendarActiveDays],
                  ].map(([label, value]) => (
                    <div key={String(label)} className="rounded-lg border border-border/60 bg-secondary/20 px-3 py-2.5">
                      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</dt>
                      <dd className="mt-0.5 text-base font-bold">{value === null || value === undefined ? '—' : formatNumber(Number(value))}</dd>
                    </div>
                  ))}
                </dl>
                {contributions.repositoriesContributedTo.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {contributions.repositoriesContributedTo.map((repo) => (
                      <a
                        key={repo}
                        href={`https://github.com/${repo}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="rounded-full border border-border/70 bg-card/50 px-2.5 py-1 text-xs font-medium hover:border-primary/40 hover:text-primary"
                      >
                        {repo}
                      </a>
                    ))}
                  </div>
                ) : null}
                {contributions.limitations[0] ? (
                  <p className="text-xs text-muted-foreground">{contributions.limitations[0]}</p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {contributions.reason ?? 'GraphQL contribution analysis is not available for this profile.'}
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        <ScorePanel score={score} />

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between gap-2">
                Selected insights
                <Badge variant="secondary">{insights.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {insights.length > 0 ? (
                <InsightsList insights={insights.slice(0, 4)} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Not enough public data to generate meaningful insights yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-primary" /> Quick signals
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <Code2 className="h-4 w-4" /> Primary language
                  </dt>
                  <dd className="font-medium">{languages.primaryLanguage ?? 'Unknown'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <Layers className="h-4 w-4" /> Languages found
                  </dt>
                  <dd className="font-medium">{formatNumber(languages.diversity.distinctLanguages)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <GitFork className="h-4 w-4" /> Forks received
                  </dt>
                  <dd className="font-medium">{formatNumber(statistics.totalForks)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <Activity className="h-4 w-4" /> Commits pushed (30d)
                  </dt>
                  <dd className="font-medium">{formatNumber(activity.commitsPushedLast30Days)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    <Activity className="h-4 w-4" /> Public events (7d)
                  </dt>
                  <dd className="font-medium">{formatNumber(activity.eventsLast7Days)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Language distribution</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Share of analyzed bytes, by language.</p>
            </div>
            <Link
              to={`/u/${profile.login}/languages`}
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <LanguageDonut languages={languages.byBytes} height={240} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Recent public activity</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Limited to GitHub&apos;s public events feed (max ~90 days).
              </p>
            </div>
            <Link
              to={`/u/${profile.login}/activity`}
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <ActivityChart data={activity.byDay} />
            <ActivityTimeline events={activity.recentEvents} limit={4} />
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="top-repos-heading">
        <SectionHeading
          title="Top repositories"
          description="Ranked by community engagement, then recency. Forks and archived repositories are included but labeled."
          action={
            <Link
              to={`/u/${profile.login}/repositories`}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            >
              All repositories <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
          className="mb-4"
        />
        {topRepositories.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {topRepositories.map((repo) => (
              <RepoCard key={repo.id} repo={repo} />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No public repositories were returned for this account.
          </Card>
        )}
      </section>

      <section aria-labelledby="recent-repos-heading">
        <SectionHeading
          title="Recently updated"
          description="The most recently pushed public repositories, regardless of popularity."
          className="mb-4"
        />
        {recentRepositories.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {recentRepositories.map((repo) => (
              <RepoCard key={repo.id} repo={repo} />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No recently updated public repositories were returned.
          </Card>
        )}
      </section>

      <DataNote title="How to read this analysis">
        <ul className="list-inside list-disc space-y-1">
          {data.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </DataNote>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BookMarked className="h-4 w-4 text-primary" />
          Want to keep this profile handy?
        </div>
        <div className="flex flex-wrap gap-2">
          <SaveProfileButton username={profile.login} />
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh analysis
          </Button>
        </div>
      </div>
    </div>
  );
}
