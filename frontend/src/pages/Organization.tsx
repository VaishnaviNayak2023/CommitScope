import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Building2, FolderGit2, Search, Star, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DashboardSkeleton } from '@/components/profile/DashboardSkeleton';
import { ErrorState } from '@/components/common/error-state';
import { StatCard } from '@/components/common/stat-card';
import { Badge } from '@/components/common/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/card';
import { Button, buttonVariants } from '@/components/common/button';
import { Input } from '@/components/common/input';
import { DataNote } from '@/components/common/data-note';
import { SectionHeading } from '@/components/common/section-heading';
import { RepoCard } from '@/components/repositories/RepoCard';
import { fetchOrganizationDashboard } from '@/services/github';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { useLanguage } from '@/i18n/LanguageContext';
import { cn, formatNumber, isValidUsername } from '@/lib/utils';

export function OrganizationHome() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const org = value.trim().toLowerCase();
    if (!isValidUsername(org)) {
      setError('Enter a valid GitHub organization login (letters, numbers and single hyphens).');
      return;
    }
    setError(null);
    navigate(`/org/${org}`);
  };

  return (
    <div className="mx-auto max-w-2xl py-8">
      <PageHeader
        eyebrow={t('org.heading')}
        title={t('org.heading')}
        description={t('org.subtitle')}
      />
      <form onSubmit={onSubmit} className="space-y-2" noValidate>
        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card/70 p-2 shadow-card sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={t('org.placeholder')}
              aria-label="GitHub organization"
              aria-invalid={Boolean(error)}
              autoComplete="off"
              spellCheck={false}
              className="border-transparent bg-transparent pl-9 shadow-none focus-visible:ring-0 h-11"
            />
          </div>
          <Button type="submit" variant="gradient">
            <Search className="h-4 w-4" /> {t('org.button')}
          </Button>
        </div>
        {error ? (
          <p role="alert" className="px-1 text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}
      </form>
      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Try an example:</span>
        {['github', 'microsoft', 'vercel'].map((org) => (
          <Link
            key={org}
            to={`/org/${org}`}
            className="rounded-full border border-border/70 bg-card/50 px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            @{org}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function OrganizationPage() {
  const { t } = useLanguage();
  const { org = '' } = useParams<{ org: string }>();
  const query = useQuery({
    queryKey: ['github', 'organization', org],
    queryFn: () => fetchOrganizationDashboard(org),
    enabled: org.length > 0,
  });

  if (query.isLoading) return <DashboardSkeleton />;

  if (query.isError || !query.data) {
    const status = getApiStatusCode(query.error);
    const notFound = status === 404;
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ErrorState
          title={notFound ? 'GitHub organization not found' : 'Could not analyze this organization'}
          message={
            notFound
              ? `We could not find a public GitHub organization named "${org}". If this is a personal account, analyze it from the home page instead.`
              : getApiErrorMessage(query.error)
          }
          onRetry={() => void query.refetch()}
          backHref="/org"
        />
      </div>
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization analysis"
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.profile.name || data.profile.login}
            <Badge variant="outline" className="text-xs font-normal">
              @{data.profile.login}
            </Badge>
            <Badge variant="secondary">Organization</Badge>
          </span>
        }
        description={data.profile.bio ?? 'No public bio provided for this organization.'}
        actions={
          <a
            href={data.profile.htmlUrl}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            View on GitHub <ArrowRight className="h-3.5 w-3.5" />
          </a>
        }
      />

      {data.memberWarning ? <DataNote variant="warning" title="Public members unavailable">{data.memberWarning}</DataNote> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Public repositories"
          value={formatNumber(data.statistics.publicRepos)}
          icon={FolderGit2}
          tone="accent"
        />
        <StatCard
          label="Stars received"
          value={formatNumber(data.statistics.totalStars)}
          hint={`Across ${formatNumber(data.statistics.total)} analyzed repositories`}
          icon={Star}
          tone="warning"
        />
        <StatCard
          label={t('org.members')}
          value={formatNumber(data.memberCount)}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="Followers"
          value={formatNumber(data.profile.followers)}
          hint={`Primary language: ${data.languages.primaryLanguage ?? 'Unknown'}`}
          icon={Building2}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between gap-2">
            {t('org.members')}
            <Badge variant="secondary">{data.memberCount}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.members.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {data.members.map((member) => (
                <a
                  key={member.id}
                  href={member.htmlUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center gap-2 rounded-full border border-border/70 bg-card/50 py-1 pl-1 pr-3 text-xs font-medium transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <img src={member.avatarUrl} alt="" className="h-6 w-6 rounded-full" loading="lazy" />
                  @{member.login}
                </a>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('org.noMembers')}</p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="org-top-repos-heading">
        <SectionHeading title={t('org.topRepos')} description="Ranked by community engagement, then recency." className="mb-4" />
        {data.topRepositories.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.topRepositories.map((repo) => (
              <RepoCard key={repo.id} repo={repo} />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No public repositories were returned for this organization.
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
    </div>
  );
}
