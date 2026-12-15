import { z } from 'zod';
import { GITHUB_USERNAME_REGEX } from '../utils/mappers.js';

export const usernameSchema = z
  .string()
  .trim()
  .min(1, 'GitHub username is required.')
  .max(39, 'GitHub usernames cannot exceed 39 characters.')
  .regex(
    GITHUB_USERNAME_REGEX,
    'Enter a valid GitHub username (letters, numbers and single hyphens; cannot start or end with a hyphen).',
  )
  .transform((value) => value.toLowerCase());

export const usernameParamSchema = z.object({ username: usernameSchema });

export const orgParamSchema = z.object({ org: usernameSchema });

const repositorySortSchema = z.enum(['stars', 'forks', 'updated', 'created', 'name']);
const repositoryTypeSchema = z.enum(['all', 'sources', 'forks']);
const archivedSchema = z.enum(['all', 'active', 'only']);

export const repositoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100).default(1),
    perPage: z.coerce.number().int().min(1).max(60).default(12),
    sort: repositorySortSchema.default('updated'),
    order: z.enum(['asc', 'desc']).default('desc'),
    language: z.string().trim().max(50).optional(),
    type: repositoryTypeSchema.default('all'),
    archived: archivedSchema.default('all'),
    q: z.string().trim().max(100).optional(),
  })
  .strict();

export type RepositoryQuery = z.infer<typeof repositoryQuerySchema>;

export const compareQuerySchema = z
  .object({
    user1: usernameSchema,
    user2: usernameSchema,
  })
  .refine((data) => data.user1 !== data.user2, {
    message: 'Choose two different GitHub usernames to compare.',
    path: ['user2'],
  });

export type CompareQuery = z.infer<typeof compareQuerySchema>;

export const savedProfileSchema = z
  .object({
    githubUsername: usernameSchema,
  })
  .strict();

export const historyIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'History id is invalid.'),
});
