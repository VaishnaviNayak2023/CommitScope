import {
  Building2,
  CalendarDays,
  ExternalLink,
  FolderGit2,
  Link2,
  MapPin,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProfileView } from '@/types/api';
import { Badge } from '@/components/common/badge';
import { Card } from '@/components/common/card';
import { UserAvatar } from '@/components/common/user-avatar';
import { buttonVariants } from '@/components/common/button';
import { cn, formatDate, formatNumber, normalizeWebsite } from '@/lib/utils';

interface ProfileOverviewCardProps {
  profile: ProfileView;
  actions?: React.ReactNode;
}

export function ProfileOverviewCard({ profile, actions }: ProfileOverviewCardProps) {
  const website = normalizeWebsite(profile.blog);

  return (
    <Card className="overflow-hidden">
      <div className="h-20 bg-gradient-to-r from-violet-600/35 via-purple-600/20 to-blue-600/30" />
      <div className="p-5 sm:p-6">
        <div className="-mt-14 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-end gap-4">
            <UserAvatar
              src={profile.avatarUrl}
              name={profile.name}
              username={profile.login}
              size="xl"
              className="border-4 border-card shadow-xl"
            />
            <div className="pb-1">
              <h2 className="text-xl font-bold leading-tight sm:text-2xl">
                <Link to={`/u/${profile.login}`} className="hover:text-primary">
                  {profile.name || profile.login}
                </Link>
              </h2>
              <a
                href={profile.htmlUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                @{profile.login}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
          {actions ? <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div> : null}
        </div>

        {profile.bio ? (
          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
        ) : (
          <p className="mt-5 text-sm italic text-muted-foreground/70">No bio provided.</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">
            <CalendarDays className="h-3 w-3" /> {profile.accountAge.label} on GitHub
          </Badge>
          <Badge variant="outline">Joined {formatDate(profile.createdAt)}</Badge>
          <Badge variant={profile.completeness.percentage >= 70 ? 'success' : 'warning'}>
            {profile.completeness.percentage}% profile complete
          </Badge>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-border/60 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {profile.location ? (
            <div>
              <dt className="sr-only">Location</dt>
              <dd className="flex items-center gap-2.5 truncate text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" />
                {profile.location}
              </dd>
            </div>
          ) : null}
          {profile.company ? (
            <div>
              <dt className="sr-only">Company</dt>
              <dd className="flex items-center gap-2.5 truncate text-muted-foreground">
                <Building2 className="h-4 w-4 shrink-0" />
                {profile.company}
              </dd>
            </div>
          ) : null}
          {website ? (
            <div>
              <dt className="sr-only">Website</dt>
              <dd className="flex items-center gap-2.5 truncate">
                <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <a
                  href={website}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-accent hover:underline"
                >
                  {profile.blog?.replace(/^https?:\/\//, '')}
                </a>
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="sr-only">Community</dt>
            <dd className="flex items-center gap-2.5 text-muted-foreground">
              <Users className="h-4 w-4 shrink-0" />
              <span>
                <span className="font-semibold text-foreground">{formatNumber(profile.followers)}</span> followers ·{' '}
                <span className="font-semibold text-foreground">{formatNumber(profile.following)}</span> following
              </span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Public repositories</dt>
            <dd className="flex items-center gap-2.5 text-muted-foreground">
              <FolderGit2 className="h-4 w-4 shrink-0" />
              <span>
                <span className="font-semibold text-foreground">{formatNumber(profile.publicRepos)}</span> public
                repositories
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <a
            href={profile.htmlUrl}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-fit')}
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open GitHub profile
          </a>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
            <span>Profile completeness</span>
            <span className="tabular-nums">
              {profile.completeness.filled}/{profile.completeness.total} fields
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-[width] duration-700"
              style={{ width: `${profile.completeness.percentage}%` }}
            />
          </div>
          {profile.completeness.missing.length > 0 ? (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Missing: {profile.completeness.missing.join(', ')}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
