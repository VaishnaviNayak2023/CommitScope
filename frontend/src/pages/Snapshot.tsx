import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Camera, FolderGit2, Star, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DashboardSkeleton } from '@/components/profile/DashboardSkeleton';
import { ErrorState } from '@/components/common/error-state';
import { StatCard } from '@/components/common/stat-card';
import { Badge } from '@/components/common/badge';
import { Card } from '@/components/common/card';
import { RepoCard } from '@/components/repositories/RepoCard';
import { SectionHeading } from '@/components/common/section-heading';
import { DataNote } from '@/components/common/data-note';
import { fetchSnapshot } from '@/services/snapshots';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { useLanguage } from '@/i18n/LanguageContext';
import { formatDateTime, formatNumber } from '@/lib/utils';

export function SnapshotPage() {
  const { t } = useLanguage();
  const { snapshotId = '' } = useParams<{ snapshotId: string }>();
  const query = useQuery({
    queryKey: ['snapshot', snapshotId],
    queryFn: () => fetchSnapshot(snapshotId),
    enabled: snapshotId.length > 0,
  });

  if (query.isLoading) return <DashboardSkeleton />;

  if (query.isError || !query.data) {
    const status = getApiStatusCode(query.error);
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ErrorState
          title={status === 404 ? t('snapshot.notFoundTitle') : 'Could not load this snapshot'}
          message={
            status === 404
              ? 'This snapshot does not exist or is no longer available. Snapshot links are permanent, so check that the full link was copied correctly.'
              : getApiErrorMessage(query.error)
          }
          onRetry={() => void query.refetch()}
          backHref="/"
        />
      </div>
    );
  }

  const { data } = query.data;
  const generatedLabel = t('snapshot.generatedAt', { date: formatDateTime(query.data.generatedAt) });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('snapshot.immutable')}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.profile.name || data.profile.login}
            <Badge variant="outline" className="text-xs font-normal">
              @{data.profile.login}
            </Badge>
          </span>
        }
        description={generatedLabel}
        actions={
          <Link
            to={`/u/${data.profile.login}`}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-transparent px-3 text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-primary/5"
          >
            <Camera className="h-4 w-4" /> View live analysis
          </Link>
        }
      />

      <DataNote title={t('snapshot.immutable')}>
        This report was frozen at generation time and will never be updated, even as the GitHub profile
        changes.{' '}
        {query.data.persistent
          ? 'It is stored in the database and survives server restarts.'
          : 'Note: this snapshot is currently held in server memory only (no database configured), so it may be lost when the server restarts.'}
      </DataNote>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Activity score" value={`${Math.round(data.score.score)}`} hint={`${data.score.grade} · ${data.score.confidenceLabel}`} tone="accent" />
        <StatCard
          label="Total stars"
          value={formatNumber(data.statistics.totalStars)}
          hint={`Across ${formatNumber(data.statistics.total)} public repositories`}
          icon={Star}
          tone="warning"
        />
        <StatCard
          label="Repositories"
          value={formatNumber(data.statistics.publicRepos)}
          hint={`${formatNumber(data.statistics.originals)} originals`}
          icon={FolderGit2}
        />
        <StatCard
          label="Followers"
          value={formatNumber(data.profile.followers)}
          hint={`Primary language: ${data.languages.primaryLanguage ?? 'Unknown'}`}
          icon={Users}
          tone="success"
        />
      </div>

      {data.profile.bio ? (
        <Card className="p-6">
          <p className="text-sm leading-relaxed text-muted-foreground">{data.profile.bio}</p>
        </Card>
      ) : null}

      <section aria-labelledby="snapshot-repos-heading">
        <SectionHeading title={t('snapshot.topRepos')} className="mb-4" />
        {data.topRepositories.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.topRepositories.map((repo) => (
              <RepoCard key={repo.id} repo={repo} />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No public repositories were included in this snapshot.
          </Card>
        )}
      </section>

      <DataNote title="Limitations recorded at generation time">
        <ul className="list-inside list-disc space-y-1">
          {data.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
      </DataNote>
    </div>
  );
}
