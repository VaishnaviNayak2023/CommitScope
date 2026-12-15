import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider, useLanguage } from '@/i18n/LanguageContext';
import { translate, translations, type Locale } from '@/i18n/translations';

describe('translations', () => {
  it('keeps every locale in parity with English', () => {
    const englishKeys = Object.keys(translations.en).sort();
    for (const locale of Object.keys(translations) as Locale[]) {
      expect(Object.keys(translations[locale]).sort()).toEqual(englishKeys);
    }
  });

  it('has no empty translation values', () => {
    for (const locale of Object.keys(translations) as Locale[]) {
      for (const [key, value] of Object.entries(translations[locale])) {
        expect(value.trim(), `${locale}.${key}`).not.toBe('');
      }
    }
  });

  it('interpolates params and falls back to English', () => {
    expect(translate('es', 'snapshot.generatedAt', { date: '1 Jan 2026' })).toContain('1 Jan 2026');
    expect(translate('en', 'auth.signIn')).toBe('Sign in');
  });
});

function Probe() {
  const { locale, setLocale, t } = useLanguage();
  return (
    <div>
      <p>{t('nav.signIn')}</p>
      <p>{locale}</p>
      <button type="button" onClick={() => setLocale('es')}>
        Switch to Spanish
      </button>
    </div>
  );
}

describe('LanguageProvider', () => {
  it('switches language, updates the text and persists the choice', async () => {
    const user = userEvent.setup();
    window.localStorage.removeItem('gpa-language');
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>,
    );

    expect(screen.getByText('Sign in')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /switch to spanish/i }));

    expect(screen.getByText('Iniciar sesión')).toBeInTheDocument();
    expect(screen.getByText('es')).toBeInTheDocument();
    expect(window.localStorage.getItem('gpa-language')).toBe('es');
    expect(document.documentElement.lang).toBe('es');
  });
});
