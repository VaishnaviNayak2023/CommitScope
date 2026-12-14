import { useState } from 'react';
import { Link } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bookmark, Clock3, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/common/card';
import { Badge } from '@/components/common/badge';
import { Button } from '@/components/common/button';
import { Input } from '@/components/common/input';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { Skeleton } from '@/components/common/skeleton';
import { DataNote } from '@/components/common/data-note';
import {
  useClearHistory,
  useDeleteHistoryEntry,
  useRemoveSavedProfile,
  useSaveProfile,
  useSavedProfiles,
  useSearchHistory,
} from '@/hooks/useUsers';
import { getApiErrorMessage, getApiStatusCode } from '@/services/api';
import { GITHUB_USERNAME_REGEX, formatDateTime, relativeTime } from '@/lib/utils';

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'Enter a GitHub username.')
    .regex(GITHUB_USERNAME_REGEX, 'Enter a valid GitHub username.'),
});

type FormValues = z.infer<typeof schema>;

export function SavedProfiles() {
  const savedQuery = useSavedProfiles();
  const historyQuery = useSearchHistory();
  const saveMutation = useSaveProfile();
  const removeMutation = useRemoveSavedProfile();
  const deleteHistory = useDeleteHistoryEntry();
  const clearHistory = useClearHistory();
  const [confirmClear, setConfirmClear] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '' },
  });

  const onSave = async (values: FormValues) => {
    try {
      await saveMutation.mutateAsync(values.username.trim().toLowerCase());
      toast.success(`Saved @${values.username.trim()}.`);
      reset();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const onRemove = async (username: string) => {
    try {
      await removeMutation.mutateAsync(username);
      toast.success(`Removed @${username}.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const onDeleteHistory = async (id: string) => {
    try {
      await deleteHistory.mutateAsync(id);
      toast.success('Search history entry removed.');
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const onClearHistory = async () => {
    try {
      await clearHistory.mutateAsync();
      setConfirmClear(false);
      toast.success('Search history cleared.');
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  const accountsUnavailable = getApiStatusCode(savedQuery.error) === 503;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your workspace"
        title="Saved profiles & history"
        description="Profiles you bookmarked and the searches you ran while signed in. This data is stored only for your account."
      />

      <Card className="p-5">
        <form onSubmit={handleSubmit(onSave)} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
          <div className="flex-1 space-y-1.5">
            <label htmlFor="save-username" className="text-sm font-medium">
              Save a GitHub profile
            </label>
            <Input
              id="save-username"
              placeholder="GitHub username"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              invalid={Boolean(errors.username)}
              {...register('username')}
            />
            {errors.username ? <p className="text-xs text-destructive">{errors.username.message}</p> : null}
          </div>
          <Button type="submit" variant="gradient" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Save profile
          </Button>
        </form>
      </Card>

      {accountsUnavailable ? (
        <DataNote variant="warning" title="Accounts are temporarily unavailable">
          Saved profiles and search history need the database, which is not connected right now. Public profile
          analysis still works normally.
        </DataNote>
      ) : null}

      <section aria-labelledby="saved-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="saved-heading" className="flex items-center gap-2 text-lg font-semibold">
            <Bookmark className="h-4 w-4 text-primary" /> Saved profiles
            {savedQuery.data ? <Badge variant="secondary">{savedQuery.data.length}</Badge> : null}
          </h2>
        </div>

        {savedQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-24" />
            ))}
          </div>
        ) : savedQuery.isError && !accountsUnavailable ? (
          <ErrorState
            title="Could not load saved profiles"
            message={getApiErrorMessage(savedQuery.error)}
            onRetry={() => void savedQuery.refetch()}
          />
        ) : !savedQuery.data || savedQuery.data.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No saved profiles yet"
            description="Analyze a profile and use the Save button, or add a username above."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedQuery.data.map((entry) => (
              <Card key={entry.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <Link
                    to={`/u/${entry.githubUsername}`}
                    className="truncate text-sm font-semibold hover:text-primary"
                  >
                    @{entry.githubUsername}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Saved {relativeTime(entry.savedAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove @${entry.githubUsername}`}
                  onClick={() => void onRemove(entry.githubUsername)}
                  disabled={removeMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="history-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="history-heading" className="flex items-center gap-2 text-lg font-semibold">
            <Clock3 className="h-4 w-4 text-accent" /> Search history
            {historyQuery.data ? <Badge variant="secondary">{historyQuery.data.length}</Badge> : null}
          </h2>
          {historyQuery.data && historyQuery.data.length > 0 ? (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Clear all history?</span>
                <Button variant="destructive" size="sm" onClick={() => void onClearHistory()} disabled={clearHistory.isPending}>
                  {clearHistory.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Confirm
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setConfirmClear(true)}>
                <X className="h-3.5 w-3.5" /> Clear history
              </Button>
            )
          ) : null}
        </div>

        {historyQuery.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-14" />
            ))}
          </div>
        ) : historyQuery.isError && !accountsUnavailable ? (
          <ErrorState
            title="Could not load search history"
            message={getApiErrorMessage(historyQuery.error)}
            onRetry={() => void historyQuery.refetch()}
          />
        ) : !historyQuery.data || historyQuery.data.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No searches recorded yet"
            description="While signed in, every profile you analyze is added here so you can jump back quickly."
          />
        ) : (
          <Card className="divide-y divide-border/60">
            {historyQuery.data.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 p-3.5">
                <div className="min-w-0">
                  <Link to={`/u/${entry.githubUsername}`} className="text-sm font-medium hover:text-primary">
                    @{entry.githubUsername}
                  </Link>
                  <p className="text-[11px] text-muted-foreground" title={formatDateTime(entry.searchedAt)}>
                    {relativeTime(entry.searchedAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove search for @${entry.githubUsername}`}
                  onClick={() => void onDeleteHistory(entry.id)}
                  disabled={deleteHistory.isPending}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
