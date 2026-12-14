import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatCompactNumber,
  formatNumber,
  formatPercent,
  getInitials,
  isValidUsername,
  languageColor,
  normalizeWebsite,
  pluralize,
  relativeTime,
} from '@/lib/utils';

describe('formatNumber', () => {
  it('formats integers with grouping', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
  });

  it('falls back to zero for invalid values', () => {
    expect(formatNumber(null)).toBe('0');
    expect(formatNumber(Number.NaN)).toBe('0');
  });
});

describe('formatCompactNumber', () => {
  it('keeps small values intact', () => {
    expect(formatCompactNumber(999)).toBe('999');
  });

  it('compacts large values', () => {
    expect(formatCompactNumber(15400)).toBe('15.4K');
  });
});

describe('formatPercent', () => {
  it('formats with requested precision', () => {
    expect(formatPercent(42.345)).toBe('42.3%');
    expect(formatPercent(42.345, 0)).toBe('42%');
  });
});

describe('formatBytes', () => {
  it('uses binary units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(1024 * 1024 * 3)).toBe('3.0 MB');
  });
});

describe('getInitials', () => {
  it('derives initials from a name', () => {
    expect(getInitials('Ada Lovelace')).toBe('AL');
  });

  it('handles a single name', () => {
    expect(getInitials('octocat')).toBe('OC');
  });

  it('handles empty input', () => {
    expect(getInitials('')).toBe('?');
    expect(getInitials(null)).toBe('?');
  });
});

describe('isValidUsername', () => {
  it('accepts valid GitHub usernames', () => {
    expect(isValidUsername('octocat')).toBe(true);
    expect(isValidUsername('my-user')).toBe(true);
    expect(isValidUsername('a')).toBe(true);
  });

  it('rejects invalid usernames', () => {
    expect(isValidUsername('-leading')).toBe(false);
    expect(isValidUsername('trailing-')).toBe(false);
    expect(isValidUsername('double--hyphen')).toBe(false);
    expect(isValidUsername('has space')).toBe(false);
    expect(isValidUsername('a'.repeat(40))).toBe(false);
    expect(isValidUsername('')).toBe(false);
  });
});

describe('languageColor', () => {
  it('returns known colors', () => {
    expect(languageColor('TypeScript')).toBe('#3178c6');
  });

  it('is deterministic for unknown languages', () => {
    expect(languageColor('Brainfuck')).toBe(languageColor('Brainfuck'));
    expect(languageColor('Brainfuck')).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('normalizeWebsite', () => {
  it('adds https to bare domains', () => {
    expect(normalizeWebsite('example.com')).toBe('https://example.com');
  });

  it('preserves existing protocols', () => {
    expect(normalizeWebsite('http://example.com')).toBe('http://example.com');
  });

  it('returns null for empty values', () => {
    expect(normalizeWebsite('')).toBeNull();
    expect(normalizeWebsite(null)).toBeNull();
    expect(normalizeWebsite('   ')).toBeNull();
  });
});

describe('relativeTime', () => {
  it('handles invalid input', () => {
    expect(relativeTime(null)).toBe('Unknown');
    expect(relativeTime('not-a-date')).toBe('Unknown');
  });

  it('describes a recent timestamp', () => {
    expect(relativeTime(new Date().toISOString())).toMatch(/now|second/i);
  });
});

describe('pluralize', () => {
  it('returns singular for one', () => {
    expect(pluralize(1, 'repository')).toBe('repository');
  });

  it('returns plural otherwise', () => {
    expect(pluralize(2, 'repository')).toBe('repositories');
    expect(pluralize(2, 'match', 'matches')).toBe('matches');
  });
});
