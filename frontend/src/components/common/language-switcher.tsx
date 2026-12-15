import { Globe } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { SUPPORTED_LOCALES, type Locale } from '@/i18n/translations';
import { cn } from '@/lib/utils';

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useLanguage();

  return (
    <label className={cn('relative inline-flex items-center', className)}>
      <Globe className="pointer-events-none absolute left-2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Language</span>
      <select
        value={locale}
        onChange={(event) => setLocale(event.target.value as Locale)}
        aria-label="Language"
        className="h-9 cursor-pointer appearance-none rounded-lg border border-border/70 bg-card/60 pl-8 pr-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {SUPPORTED_LOCALES.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
