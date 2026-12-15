import { Link } from 'react-router-dom';
import { Github, Heart, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';

const repositoryUrl =
  (import.meta.env.VITE_REPOSITORY_URL as string | undefined)?.trim() ||
  'https://github.com/github/docs';

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="mt-auto border-t border-border/60 bg-background/60">
      <div className="container py-10">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600">
                <Github className="h-4 w-4 text-white" />
              </span>
              <span className="text-sm font-bold">GitHub Profile Analyzer</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{t('footer.tagline')}</p>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-success" />
              {t('footer.publicOnly')}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t('footer.product')}</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link to="/" className="transition-colors hover:text-foreground">
                  {t('footer.analyzeProfile')}
                </Link>
              </li>
              <li>
                <Link to="/compare" className="transition-colors hover:text-foreground">
                  {t('footer.compareDevelopers')}
                </Link>
              </li>
              <li>
                <Link to="/org" className="transition-colors hover:text-foreground">
                  {t('nav.organizations')}
                </Link>
              </li>
              <li>
                <Link to="/saved" className="transition-colors hover:text-foreground">
                  {t('footer.savedProfiles')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="transition-colors hover:text-foreground">
                  {t('footer.signIn')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t('footer.resources')}</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <a
                  href="https://docs.github.com/en/rest"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition-colors hover:text-foreground"
                >
                  GitHub REST API
                </a>
              </li>
              <li>
                <a
                  href="https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition-colors hover:text-foreground"
                >
                  API rate limits
                </a>
              </li>
              <li>
                <a
                  href={repositoryUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition-colors hover:text-foreground"
                >
                  Project documentation
                </a>
              </li>
              <li>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition-colors hover:text-foreground"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>

          <div id="limitations">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t('footer.dataNotes')}</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li>{t('footer.publicReposOnly')}</li>
              <li>{t('footer.limitedFeed')}</li>
              <li>{t('footer.notSkill')}</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} GitHub Profile Analyzer. Not affiliated with GitHub, Inc.
          </p>
          <p className="flex items-center gap-1.5">
            {t('footer.builtWith')} <Heart className="h-3.5 w-3.5 text-rose-400" /> {t('footer.forDevelopers')}
          </p>
        </div>
      </div>
    </footer>
  );
}
