import { Link, useParams } from 'react-router-dom';
import { Activity, CalendarClock, GitCommitHorizontal, GitPullRequest, Info } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileTabs } from '@/components/profile/ProfileTabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { Badge } from '@/components/common/badge';
import { DataNote } from '@/components/common/data-note';
import { ErrorState } from '@/components/common/error-state';
import { Skeleton } from '@/components/common/skeleton';
import { StatCard } from '@/components/common/stat-card';
import { buttonVariants } from '@/components/common/button';
import { ActivityChart } from '@/components/charts/ActivityChart';
import { EventTypeChart } from '@/components/charts/EventTypeChart';
import { ActivityTimeline } from '@/components/analytics/ActivityTimeline';
import { useActivity } from '@/hooks/useGithub';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { cn, formatDate, formatNumber, relativeTime } from '@/lib/utils';

export function ActivityPage() {
  const { username = '' } = useParams<{ username: string }>();
  const { data, isLoading, isError, error, refetch } = useActivity(username);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Activity" title={`@${username} public activity`} backHref={`/u/${username}`} />
        <ProfileTabs username={username} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ErrorState
          title={getApiStatusCode(error) === 404 ? 'GitHub user not found' : 'Could not load activity'}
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

  const { activity } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Public activity"
        title={`@${username} recent activity`}
        description="A snapshot of the public GitHub events feed. This is a limited recent window, not a complete contribution history."
        backHref={`/u/${username}`}
        backLabel="Back to overview"
        actions={
          <Link
            to={`/u/${username}`}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Back to dashboard
          </Link>
        }
      />

      <ProfileTabs username={username} />

      <DataNote variant="warning" title="What this data is — and is not">
        <p>{activity.note}</p>
        <ul className="list-inside list-disc space-y-1">
          {activity.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </DataNote>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Public events captured"
          value={formatNumber(activity.totalEvents)}
          hint={`Within GitHub's recent events window`}
          icon={Activity}
          tone="accent"
        />
        <StatCard
          label="Pushes (30d)"
          value={formatNumber(activity.commitsPushedLast30Days)}
          hint={`${formatNumber(activity.pushes)} push events in the window`}
          icon={GitCommitHorizontal}
          tone="success"
        />
        <StatCard
          label="Active days (30d)"
          value={formatNumber(activity.activeDaysLast30)}
          hint={`${formatNumber(activity.activeDaysLast90)} active days in the last 90`}
          icon={CalendarClock}
          tone="warning"
        />
        <StatCard
          label="Pull requests"
          value={formatNumber(activity.pullRequests)}
          hint={`${formatNumber(activity.issues)} issue events · ${formatNumber(activity.releases)} releases`}
          icon={GitPullRequest}
          tone="default"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Events per day (last 30 days)</CardTitle>
            <p className="text-xs text-muted-foreground">
              Zero bars mean no public events were returned for that day — not proof of inactivity.
            </p>
          </CardHeader>
          <CardContent>
            <ActivityChart data={activity.byDay} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Event types</CardTitle>
            <p className="text-xs text-muted-foreground">Counts of each event type within the window.</p>
          </CardHeader>
          <CardContent>
            <EventTypeChart byType={activity.byType} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Events in last 7 days</dt>
                <dd className="font-semibold tabular-nums">{formatNumber(activity.eventsLast7Days)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Window analyzed</dt>
                <dd className="font-semibold">{activity.windowDays} days</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Most active day</dt>
                <dd className="font-semibold">
                  {activity.mostActiveDay
                    ? `${formatDate(`${activity.mostActiveDay.date}T00:00:00Z`)} (${activity.mostActiveDay.count})`
                    : 'No events'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Last event</dt>
                <dd className="font-semibold">
                  {activity.lastEventAt ? relativeTime(activity.lastEventAt) : 'No events returned'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Repository creations</dt>
                <dd className="font-semibold tabular-nums">{formatNumber(activity.repositoryCreations)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Stars given</dt>
                <dd className="font-semibold tabular-nums">{formatNumber(activity.watches)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Forks</dt>
                <dd className="font-semibold tabular-nums">{formatNumber(activity.forks)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border/60 pt-4">
              {activity.byType.map((type) => (
                <Badge key={type.type} variant="secondary" className="font-normal">
                  {type.label}: {type.count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Recent events</CardTitle>
            <p className="text-xs text-muted-foreground">Newest public events returned by GitHub.</p>
          </CardHeader>
          <CardContent>
            <ActivityTimeline events={activity.recentEvents} limit={20} />
          </CardContent>
        </Card>
      </div>

      <Card className="flex items-start gap-3 p-5 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p className="text-xs leading-relaxed">
          For a complete contribution history, see the user&apos;s GitHub profile directly. Private repository
          activity is never available to this tool and is never inferred.
        </p>
      </Card>
    </div>
  );
}
