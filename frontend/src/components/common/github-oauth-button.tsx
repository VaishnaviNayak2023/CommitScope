import { useQuery } from '@tanstack/react-query';
import { Github } from 'lucide-react';
import { fetchGithubOauthStatus, githubOauthLoginUrl } from '@/services/auth';
import { buttonVariants } from '@/components/common/button';
import { useLanguage } from '@/i18n/LanguageContext';
import { cn } from '@/lib/utils';

/**
 * "Continue with GitHub" button. Rendered only when the server reports
 * GitHub OAuth as configured, so email-only deployments are unaffected.
 */
export function GithubOAuthButton() {
  const { t } = useLanguage();
  const { data } = useQuery({
    queryKey: ['github-oauth-status'],
    queryFn: fetchGithubOauthStatus,
    retry: false,
    staleTime: 5 * 60_000,
  });

  if (!data?.configured) return null;

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">{t('auth.orContinueWith')}</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <a
        href={githubOauthLoginUrl()}
        className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'mt-4 w-full')}
      >
        <Github className="h-4 w-4" />
        {t('auth.continueWithGithub')}
      </a>
    </div>
  );
}
