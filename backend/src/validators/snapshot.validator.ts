import { z } from 'zod';
import { usernameSchema } from './github.validator.js';

export const createSnapshotSchema = z
  .object({
    username: usernameSchema,
  })
  .strict();

export const snapshotParamSchema = z.object({
  snapshotId: z
    .string()
    .regex(/^[a-f0-9]{32}$/, 'Snapshot id is invalid.')
    .transform((value) => value.toLowerCase()),
});
