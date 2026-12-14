import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  ExternalLink,
  GitCompareArrows,
  Scale,
  Star,
  Users,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { Badge } from '@/components/common/badge';
import { Button } from '@/components/common/button';
import { Input } from '@/components/common/input';
import { Label } from '@/components/common/label';
import { ErrorState } from '@/components/common/error-state';
import { EmptyState } from '@/components/common/empty-state';
import { Skeleton } from '@/components/common/skeleton';
import { ScoreGauge } from '@/components/common/score-gauge';
import { UserAvatar } from '@/components/common/user-avatar';
import { CompareBar } from '@/components/charts/CompareBar';
import { RepoCard } from '@/components/repositories/RepoCard';
import { useComparison } from '@/hooks/useGithub';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { GITHUB_USERNAME_REGEX, cn, formatNumber, formatPercent, languageColor } from '@/lib/utils';
import type { CompareUser } from '@/types/api';

const schema = z
  .object({
    user1: z
      .string()
      .trim()
      .min(1, 'Enter the first username.')
      .regex(GITHUB_USERNAME_REGEX, 'Enter a valid GitHub username.'),
    user2: z
      .string()
      .trim()
      .min(1, 'Enter the second username.')
      .regex(GITHUB_USERNAME_REGEX, 'Enter a valid GitHub username.'),
  })
  .refine((values) => values.user1.toLowerCase() !== values.user2.toLowerCase(), {
    message: 'Choose two different GitHub accounts.',
    path: ['user2'],
  });

type FormValues = z.infer<typeof schema>;

function MetricRow({
  label,
  left,
  right,
  format = (value: number) => formatNumber(value),
  higherIsBetter = true,
}: {
  label: string;
  left: number;
  right: number;
  format?: (value: number) => string;
  higherIsBetter?: boolean;
}) {
  const leftWins = higherIsBetter ? left > right : left < right;
  const rightWins = higherIsBetter ? right > left : right < left;
  return (
    <tr className="border-b border-border/50 last:border-0">
      <td className="py-2.5 pr-3 text-muted-foreground">{label}</td>
      <td
        className={cn(
          'py-2.5 text-right font-semibold tabular-nums',
          leftWins && 'text-success',
        )}
      >
        {format(left)}
      </td>
      <td
        className={cn(
          'py-2.5 pl-3 text-right font-semibold tabular-nums',
          rightWins && 'text-success',
        )}
      >
        {format(right)}
      </td>
    </tr>
  );
}

function UserColumn({ user, accent }: { user: CompareUser; accent: string }) {
  return (
    <Card className="h-full p-5">
      <div className="flex items-start gap-3">
        <UserAvatar src={user.profile.avatarUrl} name={user.profile.name} username={user.username} size="lg" />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold">{user.profile.name || user.username}</h2>
          <a
            href={user.profile.htmlUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            @{user.username} <ExternalLink className="h-3 w-3" />
          </a>
          {user.profile.bio ? (
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{user.profile.bio}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-4 rounded-xl border border-border/60 bg-secondary/20 p-3">
        <ScoreGauge score={user.score.score} grade={user.score.grade} size={92} strokeWidth={8} showGrade={false} />
        <div className="min-w-0 text-xs">
          <p className="font-semibold">{user.score.grade} activity</p>
          <p className="mt-0.5 text-muted-foreground">Band {user.score.band}</p>
          <Badge variant={user.score.confidence === 'high' ? 'success' : user.score.confidence === 'medium' ? 'warning' : 'destructive'} className="mt-1.5">
            {user.score.confidence} confidence
          </Badge>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-border/60 p-2.5">
          <p className="text-muted-foreground">Stars</p>
          <p className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums">
            <Star className="h-3.5 w-3.5 text-warning" /> {formatNumber(user.totalStars)}
          </p>
        </div>
        <div className="rounded-lg border border-border/60 p-2.5">
          <p className="text-muted-foreground">Forks</p>
          <p className="mt-0.5 font-semibold tabular-nums">{formatNumber(user.totalForks)}</p>
        </div>
        <div className="rounded-lg border border-border/60 p-2.5">
          <p className="text-muted-foreground">Followers</p>
          <p className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums">
            <Users className="h-3.5 w-3.5 text-accent" /> {formatNumber(user.profile.followers)}
          </p>
        </div>
        <div className="rounded-lg border border-border/60 p-2.5">
          <p className="text-muted-foreground">Original repos</p>
          <p className="mt-0.5 font-semibold tabular-nums">{formatNumber(user.originalRepositories)}</p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium">Top languages (by bytes)</span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <CalendarDays className="h-3 w-3" /> {user.accountAge.label}
          </span>
        </div>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-secondary">
          {user.languages.slice(0, 6).map((language) => (
            <div
              key={language.language}
              style={{ width: `${language.percentage}%`, backgroundColor: languageColor(language.language) }}
              title={`${language.language}: ${formatPercent(language.percentage)}`}
            />
          ))}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {user.languages.slice(0, 4).map((language) => (
            <li key={language.language} className="flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: languageColor(language.language) }}
              />
              {language.language} {formatPercent(language.percentage, 0)}
            </li>
          ))}
        </ul>
      </div>

      <Link
        to={`/u/${user.username}`}
        className={cn(
          'mt-4 inline-flex items-center gap-1 text-xs font-medium',
          accent,
          'hover:underline',
        )}
      >
        Open full analysis <ArrowUpRight className="h-3 w-3" />
      </Link>
    </Card>
  );
}

export function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const user1 = searchParams.get('user1') ?? '';
  const user2 = searchParams.get('user2') ?? '';
  const [submitted, setSubmitted] = useState(Boolean(user1 && user2));

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { user1, user2 },
  });

  const comparison = useComparison(submitted ? user1 : undefined, submitted ? user2 : undefined);

  const onSubmit = (values: FormValues) => {
    const next = new URLSearchParams();
    next.set('user1', values.user1.trim().toLowerCase());
    next.set('user2', values.user2.trim().toLowerCase());
    setSearchParams(next, { replace: false });
    setSubmitted(true);
  };

  const notFound = getApiStatusCode(comparison.error) === 404;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Compare"
        title="Compare two developers"
        description="Two public GitHub profiles, analyzed with the same pipeline and compared metric by metric. Different accounts only — no fabricated rankings."
      />

      <Card className="p-5">
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="compare-user1">First GitHub username</Label>
            <Input
              id="compare-user1"
              placeholder="e.g. torvalds"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              invalid={Boolean(errors.user1)}
              {...register('user1')}
            />
            {errors.user1 ? <p className="text-xs text-destructive">{errors.user1.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="compare-user2">Second GitHub username</Label>
            <Input
              id="compare-user2"
              placeholder="e.g. gaearon"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              invalid={Boolean(errors.user2)}
              {...register('user2')}
            />
            {errors.user2 ? <p className="text-xs text-destructive">{errors.user2.message}</p> : null}
          </div>
          <Button type="submit" variant="gradient" className="sm:w-auto">
            <GitCompareArrows className="h-4 w-4" /> Compare
          </Button>
        </form>
      </Card>

      {!submitted ? (
        <EmptyState
          icon={Scale}
          title="Pick two accounts to begin"
          description="Comparison runs the same repository, language and activity analysis for both users. Accounts must be different."
        />
      ) : comparison.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      ) : comparison.isError || !comparison.data ? (
        <ErrorState
          title={notFound ? 'One of these users was not found' : 'Could not compare these users'}
          message={
            notFound
              ? 'At least one username does not match a public GitHub account. Check both usernames and try again.'
              : getApiErrorMessage(comparison.error)
          }
          onRetry={() => void comparison.refetch()}
        />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <UserColumn user={comparison.data.user1} accent="text-violet-700 dark:text-violet-400" />
            <UserColumn user={comparison.data.user2} accent="text-blue-700 dark:text-blue-400" />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Normalized comparison</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Each metric is scaled to the larger of the two values for readability.
                </p>
              </CardHeader>
              <CardContent>
                <CompareBar user1={comparison.data.user1} user2={comparison.data.user2} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Metric breakdown</CardTitle>
                <p className="text-xs text-muted-foreground">Higher values are highlighted where relevant.</p>
              </CardHeader>
              <CardContent>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border/70 text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="pb-2 text-left font-medium">Metric</th>
                      <th className="pb-2 text-right font-medium">{comparison.data.user1.username}</th>
                      <th className="pb-2 pl-3 text-right font-medium">{comparison.data.user2.username}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <MetricRow
                      label="Activity score"
                      left={comparison.data.user1.score.score}
                      right={comparison.data.user2.score.score}
                    />
                    <MetricRow
                      label="Stars"
                      left={comparison.data.user1.totalStars}
                      right={comparison.data.user2.totalStars}
                    />
                    <MetricRow
                      label="Forks"
                      left={comparison.data.user1.totalForks}
                      right={comparison.data.user2.totalForks}
                    />
                    <MetricRow
                      label="Followers"
                      left={comparison.data.user1.profile.followers}
                      right={comparison.data.user2.profile.followers}
                    />
                    <MetricRow
                      label="Original repos"
                      left={comparison.data.user1.originalRepositories}
                      right={comparison.data.user2.originalRepositories}
                    />
                    <MetricRow
                      label="Public repos"
                      left={comparison.data.user1.totalRepositories}
                      right={comparison.data.user2.totalRepositories}
                    />
                    <MetricRow
                      label="Events (30d)"
                      left={comparison.data.user1.activity.eventsLast30Days}
                      right={comparison.data.user2.activity.eventsLast30Days}
                    />
                    <MetricRow
                      label="Active days (30d)"
                      left={comparison.data.user1.activity.activeDaysLast30}
                      right={comparison.data.user2.activity.activeDaysLast30}
                    />
                  </tbody>
                </table>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                  {comparison.data.note}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section>
              <h2 className="mb-3 text-sm font-semibold">@{comparison.data.user1.username} top repositories</h2>
              <div className="space-y-3">
                {comparison.data.user1.topRepositories.slice(0, 3).map((repo) => (
                  <RepoCard key={repo.id} repo={repo} />
                ))}
                {comparison.data.user1.topRepositories.length === 0 ? (
                  <Card className="p-6 text-center text-xs text-muted-foreground">No repositories returned.</Card>
                ) : null}
              </div>
            </section>
            <section>
              <h2 className="mb-3 text-sm font-semibold">@{comparison.data.user2.username} top repositories</h2>
              <div className="space-y-3">
                {comparison.data.user2.topRepositories.slice(0, 3).map((repo) => (
                  <RepoCard key={repo.id} repo={repo} />
                ))}
                {comparison.data.user2.topRepositories.length === 0 ? (
                  <Card className="p-6 text-center text-xs text-muted-foreground">No repositories returned.</Card>
                ) : null}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
