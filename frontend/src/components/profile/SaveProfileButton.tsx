import { useAuth } from '@/context/AuthContext';
import { useRemoveSavedProfile, useSaveProfile, useSavedProfiles } from '@/hooks/useUsers';
import { Bookmark, BookmarkCheck, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/common/button';
import { getApiErrorMessage } from '@/services/api';

export function SaveProfileButton({ username }: { username: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const savedQuery = useSavedProfiles();
  const saveMutation = useSaveProfile();
  const removeMutation = useRemoveSavedProfile();

  const isSaved = Boolean(
    savedQuery.data?.some((entry) => entry.githubUsername.toLowerCase() === username.toLowerCase()),
  );
  const pending = saveMutation.isPending || removeMutation.isPending;

  const onClick = async () => {
    if (!user) {
      toast.info('Sign in to save profiles and keep a search history.');
      navigate('/login', { state: { from: `/u/${username}` } });
      return;
    }

    try {
      if (isSaved) {
        await removeMutation.mutateAsync(username);
        toast.success(`Removed @${username} from saved profiles.`);
      } else {
        await saveMutation.mutateAsync(username);
        toast.success(`Saved @${username}.`);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <Button variant={isSaved ? 'subtle' : 'outline'} size="sm" onClick={onClick} disabled={pending}>
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isSaved ? (
        <BookmarkCheck className="h-4 w-4" />
      ) : (
        <Bookmark className="h-4 w-4" />
      )}
      {isSaved ? 'Saved' : 'Save'}
    </Button>
  );
}
