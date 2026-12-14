import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema,
  loginSchema,
  passwordSchema,
  registerSchema,
  updateProfileSchema,
} from '../src/validators/auth.validator.js';
import {
  compareQuerySchema,
  historyIdParamSchema,
  repositoryQuerySchema,
  savedProfileSchema,
  usernameSchema,
} from '../src/validators/github.validator.js';

describe('usernameSchema', () => {
  it('trims and lowercases valid usernames', () => {
    expect(usernameSchema.parse('  OctoCat  ')).toBe('octocat');
    expect(usernameSchema.parse('my-user')).toBe('my-user');
    expect(usernameSchema.parse('a')).toBe('a');
    expect(usernameSchema.parse('a'.repeat(39))).toBe('a'.repeat(39));
  });

  it('rejects malformed usernames', () => {
    const invalid = [
      '',
      '-leading',
      'trailing-',
      'double--hyphen',
      'has space',
      'under_score',
      'a'.repeat(40),
    ];

    for (const value of invalid) {
      expect(usernameSchema.safeParse(value).success, value).toBe(false);
    }
  });
});

describe('repositoryQuerySchema', () => {
  it('applies defaults and coerces numeric query strings', () => {
    expect(repositoryQuerySchema.parse({})).toEqual({
      page: 1,
      perPage: 12,
      sort: 'updated',
      order: 'desc',
      type: 'all',
      archived: 'all',
    });

    const parsed = repositoryQuerySchema.parse({
      page: '3',
      perPage: '24',
      sort: 'stars',
      order: 'asc',
      language: 'TypeScript',
      type: 'sources',
      archived: 'active',
      q: 'api',
    });

    expect(parsed).toMatchObject({
      page: 3,
      perPage: 24,
      sort: 'stars',
      order: 'asc',
      language: 'TypeScript',
      type: 'sources',
      archived: 'active',
      q: 'api',
    });
  });

  it('rejects invalid ranges, enums and unknown keys', () => {
    expect(repositoryQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(repositoryQuerySchema.safeParse({ perPage: '61' }).success).toBe(false);
    expect(repositoryQuerySchema.safeParse({ sort: 'popularity' }).success).toBe(false);
    expect(repositoryQuerySchema.safeParse({ order: 'sideways' }).success).toBe(false);
    expect(repositoryQuerySchema.safeParse({ type: 'vendored' }).success).toBe(false);
    expect(repositoryQuerySchema.safeParse({ unexpected: 'value' }).success).toBe(false);
  });
});

describe('compareQuerySchema', () => {
  it('accepts two distinct usernames and normalizes case', () => {
    const parsed = compareQuerySchema.parse({ user1: 'Octocat', user2: 'Torvalds' });
    expect(parsed).toEqual({ user1: 'octocat', user2: 'torvalds' });
  });

  it('rejects the same username regardless of case', () => {
    const result = compareQuerySchema.safeParse({ user1: 'Octocat', user2: 'octocat' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes('user2'))).toBe(true);
    }
  });

  it('requires both usernames', () => {
    expect(compareQuerySchema.safeParse({ user1: 'octocat' }).success).toBe(false);
  });
});

describe('savedProfileSchema', () => {
  it('normalizes a valid username and rejects extra keys', () => {
    expect(savedProfileSchema.parse({ githubUsername: ' OctoCat ' })).toEqual({
      githubUsername: 'octocat',
    });
    expect(
      savedProfileSchema.safeParse({ githubUsername: 'octocat', note: 'extra' }).success,
    ).toBe(false);
  });
});

describe('historyIdParamSchema', () => {
  it('accepts 24-character hexadecimal ids', () => {
    expect(historyIdParamSchema.parse({ id: '0123456789abcdef01234567' }).id).toBe(
      '0123456789abcdef01234567',
    );
  });

  it('rejects invalid ids', () => {
    expect(historyIdParamSchema.safeParse({ id: '123' }).success).toBe(false);
    expect(historyIdParamSchema.safeParse({ id: 'zzzzzzzzzzzzzzzzzzzzzzzz' }).success).toBe(false);
  });
});

describe('passwordSchema', () => {
  it('requires length, a letter and a number', () => {
    expect(passwordSchema.safeParse('short1').success).toBe(false);
    expect(passwordSchema.safeParse('abcdefgh').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
    expect(passwordSchema.safeParse('abcdefg1').success).toBe(true);
    expect(passwordSchema.safeParse(`${'a'.repeat(71)}1`).success).toBe(true);
    expect(passwordSchema.safeParse(`${'a'.repeat(72)}1`).success).toBe(false);
  });
});

describe('auth validators', () => {
  it('normalizes registration input', () => {
    const parsed = registerSchema.parse({
      name: '  Ada Lovelace  ',
      email: '  ADA@Example.COM ',
      password: 'analytical1',
    });

    expect(parsed).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'analytical1',
    });
  });

  it('rejects unknown keys on strict schemas', () => {
    expect(
      registerSchema.safeParse({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'analytical1',
        role: 'admin',
      }).success,
    ).toBe(false);
  });

  it('rejects malformed emails', () => {
    expect(
      registerSchema.safeParse({ name: 'Ada', email: 'not-an-email', password: 'analytical1' })
        .success,
    ).toBe(false);
  });

  it('validates login input', () => {
    expect(loginSchema.parse({ email: 'ADA@Example.com', password: 'x' })).toEqual({
      email: 'ada@example.com',
      password: 'x',
    });
    expect(loginSchema.safeParse({ email: 'ada@example.com', password: '' }).success).toBe(false);
  });

  it('validates profile updates and password changes', () => {
    expect(updateProfileSchema.parse({ name: ' Ada ' })).toEqual({ name: 'Ada' });
    expect(updateProfileSchema.safeParse({ name: 'A' }).success).toBe(false);
    expect(
      changePasswordSchema.parse({ currentPassword: 'oldpass1', newPassword: 'newpass1' }),
    ).toEqual({ currentPassword: 'oldpass1', newPassword: 'newpass1' });
    expect(
      changePasswordSchema.safeParse({ currentPassword: '', newPassword: 'newpass1' }).success,
    ).toBe(false);
  });
});
