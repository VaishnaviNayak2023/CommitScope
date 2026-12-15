import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();

  const database = await import('../src/config/database.js');
  await database.connectDatabase();
  expect(mongoose.connection.readyState).toBe(1);
}, 300_000);

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    const database = await import('../src/config/database.js');
    await database.disconnectDatabase();
  }
  await mongo?.stop();
  delete process.env.MONGODB_URI;
}, 60_000);

beforeEach(async () => {
  await User.deleteMany({});
});

describe('findOrCreateGithubUser', () => {
  it('creates a password-less account for a new GitHub identity', async () => {
    const { findOrCreateGithubUser } = await import('../src/services/auth.service.js');
    const { user } = await findOrCreateGithubUser({
      githubId: 4242,
      login: 'octocat',
      name: 'The Octocat',
      email: 'octocat@example.com',
    });

    expect(user.email).toBe('octocat@example.com');
    expect(user.githubLogin).toBe('octocat');

    const stored = await User.findOne({ githubId: 4242 }).select('+passwordHash');
    expect(stored).not.toBeNull();
    expect(stored?.passwordHash).toBeUndefined();
  });

  it('returns the same account for repeat GitHub sign-ins', async () => {
    const { findOrCreateGithubUser } = await import('../src/services/auth.service.js');
    const identity = { githubId: 4242, login: 'octocat', name: 'The Octocat', email: 'octocat@example.com' };

    const first = await findOrCreateGithubUser(identity);
    const second = await findOrCreateGithubUser({ ...identity, name: 'Octo Updated' });

    expect(second.user.id).toBe(first.user.id);
    expect(second.user.name).toBe('Octo Updated');
    expect(await User.countDocuments({})).toBe(1);
  });

  it('links a GitHub identity to an existing account with the same verified email', async () => {
    const { findOrCreateGithubUser, registerUser } = await import('../src/services/auth.service.js');
    const registered = await registerUser({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'analytical1',
    });

    const linked = await findOrCreateGithubUser({
      githubId: 777,
      login: 'ada-gh',
      name: 'Ada',
      email: 'ada@example.com',
    });

    expect(linked.user.id).toBe(registered.user.id);
    expect(linked.user.githubLogin).toBe('ada-gh');
    expect(await User.countDocuments({})).toBe(1);
  });

  it('rejects password changes for GitHub-only accounts', async () => {
    const { findOrCreateGithubUser, changeUserPassword } = await import('../src/services/auth.service.js');
    const { user } = await findOrCreateGithubUser({
      githubId: 999,
      login: 'oauth-only',
      name: 'OAuth Only',
      email: 'oauth@example.com',
    });

    const error = await changeUserPassword(user.id, 'whatever1', 'newpass123').catch((e: unknown) => e);
    expect((error as { statusCode?: number }).statusCode).toBe(400);
    expect((error as { message?: string }).message).toContain('GitHub');
  });
});
