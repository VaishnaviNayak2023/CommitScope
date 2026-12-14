import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Clock3, Github, Search, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { SearchForm } from '@/components/profile/SearchForm';
import { Card } from '@/components/common/card';
import { Badge } from '@/components/common/badge';
import { EmptyState } from '@/components/common/empty-state';
import { Skeleton } from '@/components/common/skeleton';
import { buttonVariants } from '@/components/common/button';
import { useAuth } from '@/context/AuthContext';
import { useSavedProfiles, useSearchHistory } from '@/hooks/useUsers';
import { cn, relativeTime } from '@/lib/utils';

export function DashboardHub() {
  const { user } = useAuth();
  const savedQuery = useSavedProfiles();
  const historyQuery = useSearchHistory();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dashboard"
        title="Your analysis workspace"
        description="Start a new public GitHub analysis, or jump back into a profile you saved or recently searched."
        actions={
          user ? (
            <Link to="/saved" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              Manage saved profiles <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Link to="/register" className={cn(buttonVariants({ variant: 'gradient', size: 'sm' }))}>
              Create optional account
            </Link>
          )
        }
      />

      <Card className="p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Search className="h-4 w-4 text-primary" /> Analyze a GitHub profile
        </div>
        <SearchForm size="lg" />
      </Card>

      {!user ? (
        <EmptyState
          icon={Sparkles}
          title="Public analysis needs no account"
          description="Search any GitHub username above. Sign in only if you want saved profiles, search history and a personal workspace."
          action={
            <Link to="/login" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              Sign in
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Bookmark className="h-4 w-4 text-primary" /> Saved profiles
              {savedQuery.data ? <Badge variant="secondary">{savedQuery.data.length}</Badge> : null}
            </h2>
            {savedQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : !savedQuery.data || savedQuery.data.length === 0 ? (
              <Card className="p-6 text-center text-xs text-muted-foreground">
                Nothing saved yet. Use the Save button on any profile.
              </Card>
            ) : (
              <Card className="divide-y divide-border/60">
                {savedQuery.data.slice(0, 6).map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 p-3.5">
                    <Link to={`/u/${entry.githubUsername}`} className="text-sm font-medium hover:text-primary">
                      @{entry.githubUsername}
                    </Link>
                    <span className="text-[11px] text-muted-foreground">{relativeTime(entry.savedAt)}</span>
                  </div>
                ))}
              </Card>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Clock3 className="h-4 w-4 text-accent" /> Recent searches
              {historyQuery.data ? <Badge variant="secondary">{historyQuery.data.length}</Badge> : null}
            </h2>
            {historyQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : !historyQuery.data || historyQuery.data.length === 0 ? (
              <Card className="p-6 text-center text-xs text-muted-foreground">
                Searches you run while signed in will appear here.
              </Card>
            ) : (
              <Card className="divide-y divide-border/60">
                {historyQuery.data.slice(0, 6).map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 p-3.5">
                    <Link to={`/u/${entry.githubUsername}`} className="text-sm font-medium hover:text-primary">
                      @{entry.githubUsername}
                    </Link>
                    <span className="text-[11px] text-muted-foreground">{relativeTime(entry.searchedAt)}</span>
                  </div>
                ))}
              </Card>
            )}
          </section>
        </div>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Github className="h-4 w-4" /> Want to compare two accounts instead?
        </div>
        <Link to="/compare" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
          Open comparison
        </Link>
      </Card>
    </div>
  );
}
