import request from 'supertest';
import type { Express } from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { User, SearchHistory, SavedProfile } from '../src/models/User.js';

type Agent = ReturnType<typeof request.agent>;
type TestResponse = request.Response;

let mongo: MongoMemoryServer;
let app: Express;

const credentials = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'analytical1',
};

function setCookieHeader(response: TestResponse): string {
  const value = response.headers['set-cookie'];
  return Array.isArray(value) ? value.join('; ') : (value ?? '');
}

async function register(agent: Agent, overrides: Partial<typeof credentials> = {}) {
  return agent.post('/api/auth/register').send({ ...credentials, ...overrides });
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();

  const database = await import('../src/config/database.js');
  await database.connectDatabase();
  expect(mongoose.connection.readyState).toBe(1);

  const appModule = await import('../src/app.js');
  app = appModule.app;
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
  await Promise.all([User.deleteMany({}), SearchHistory.deleteMany({}), SavedProfile.deleteMany({})]);
});

describe('authentication flow', () => {
  it('registers a user, exposes only public fields and sets an httpOnly cookie', async () => {
    const agent = request.agent(app);
    const response = await register(agent);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });
    expect(response.body.data.user.id).toMatch(/^[a-f\d]{24}$/);
    expect(response.body.data.user).not.toHaveProperty('passwordHash');

    const cookie = setCookieHeader(response);
    expect(cookie).toContain('gpa_session=');
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('stores a bcrypt hash instead of the plain password', async () => {
    await register(request.agent(app));
    const stored = await User.findOne({ email: credentials.email }).select('+passwordHash');

    expect(stored).not.toBeNull();
    expect(stored?.passwordHash).not.toBe(credentials.password);
    await expect(bcrypt.compare(credentials.password, stored?.passwordHash ?? '')).resolves.toBe(true);
  });

  it('rejects duplicate email registration', async () => {
    const agent = request.agent(app);
    await register(agent);
    const duplicate = await register(agent, { name: 'Another Ada' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CONFLICT');
  });

  it('returns the current user for an authenticated session and clears it on logout', async () => {
    const agent = request.agent(app);
    const registered = await register(agent);
    const userId = registered.body.data.user.id as string;

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.id).toBe(userId);

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(200);
    expect(logout.body.data).toEqual({ loggedOut: true });

    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects invalid credentials without revealing which field was wrong', async () => {
    await register(request.agent(app));

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrong-password1' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'analytical1' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toEqual(unknownEmail.body.error);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in with a case-insensitive email', async () => {
    await register(request.agent(app));

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ADA@Example.COM', password: credentials.password });

    expect(login.status).toBe(200);
    expect(login.body.data.user.email).toBe(credentials.email);
    expect(setCookieHeader(login)).toContain('gpa_session=');
  });

  it('rejects malformed bearer tokens', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('account management', () => {
  it('updates the profile name and validates input', async () => {
    const agent = request.agent(app);
    await register(agent);

    const updated = await agent.patch('/api/users/profile').send({ name: 'Ada Byron' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.user.name).toBe('Ada Byron');

    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.name).toBe('Ada Byron');

    const invalid = await agent.patch('/api/users/profile').send({ name: 'A' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('changes the password and invalidates the old one', async () => {
    const agent = request.agent(app);
    await register(agent);

    const wrongCurrent = await agent
      .patch('/api/users/password')
      .send({ currentPassword: 'not-the-password1', newPassword: 'analytical2' });
    expect(wrongCurrent.status).toBe(401);
    expect(wrongCurrent.body.error.code).toBe('INVALID_CREDENTIALS');

    const samePassword = await agent
      .patch('/api/users/password')
      .send({ currentPassword: credentials.password, newPassword: credentials.password });
    expect(samePassword.status).toBe(400);
    expect(samePassword.body.error.code).toBe('BAD_REQUEST');

    const changed = await agent
      .patch('/api/users/password')
      .send({ currentPassword: credentials.password, newPassword: 'analytical2' });
    expect(changed.status).toBe(200);
    expect(changed.body.data).toEqual({ updated: true });

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'analytical2' });
    expect(newLogin.status).toBe(200);
  });
});

describe('saved profiles', () => {
  it('saves, deduplicates, lists and removes profiles for the current user only', async () => {
    const agent = request.agent(app);
    await register(agent);

    const created = await agent.post('/api/users/saved').send({ githubUsername: 'Octocat' });
    expect(created.status).toBe(201);
    expect(created.body.data.profile.githubUsername).toBe('octocat');
    expect(created.body.data.profile.id).toMatch(/^[a-f\d]{24}$/);

    const duplicate = await agent.post('/api/users/saved').send({ githubUsername: 'octocat' });
    expect(duplicate.status).toBe(201);
    expect(duplicate.body.data.profile.id).toBe(created.body.data.profile.id);

    const list = await agent.get('/api/users/saved');
    expect(list.status).toBe(200);
    expect(list.body.data.profiles).toHaveLength(1);
    expect(list.body.data.profiles[0].githubUsername).toBe('octocat');

    const otherAgent = request.agent(app);
    await register(otherAgent, { email: 'grace@example.com', name: 'Grace Hopper' });
    const otherList = await otherAgent.get('/api/users/saved');
    expect(otherList.body.data.profiles).toHaveLength(0);

    const removed = await agent.delete('/api/users/saved/octocat');
    expect(removed.status).toBe(200);
    expect(removed.body.data).toEqual({ removed: true });

    const missing = await agent.delete('/api/users/saved/octocat');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects invalid usernames when saving', async () => {
    const agent = request.agent(app);
    await register(agent);

    const response = await agent.post('/api/users/saved').send({ githubUsername: '-invalid-' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('search history', () => {
  it('lists, deletes and clears history entries', async () => {
    const agent = request.agent(app);
    const registered = await register(agent);
    const userId = registered.body.data.user.id as string;

    await SearchHistory.create([
      { userId, githubUsername: 'octocat', searchedAt: new Date(Date.now() - 1000) },
      { userId, githubUsername: 'torvalds', searchedAt: new Date(Date.now() - 2000) },
    ]);

    const list = await agent.get('/api/users/history');
    expect(list.status).toBe(200);
    expect(list.body.data.history).toHaveLength(2);
    expect(list.body.data.history[0].githubUsername).toBe('octocat');

    const entryId = list.body.data.history[0].id as string;
    const removed = await agent.delete(`/api/users/history/${entryId}`);
    expect(removed.status).toBe(200);

    const cleared = await agent.delete('/api/users/history');
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.removed).toBe(1);

    const empty = await agent.get('/api/users/history');
    expect(empty.body.data.history).toHaveLength(0);
  });

  it('validates history ids and rejects unknown entries', async () => {
    const agent = request.agent(app);
    await register(agent);

    const invalid = await agent.delete('/api/users/history/not-an-id');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await agent.delete('/api/users/history/0123456789abcdef01234567');
    expect(missing.status).toBe(404);
  });

  it('deduplicates searches recorded within the recent window', async () => {
    const registered = await register(request.agent(app));
    const userId = registered.body.data.user.id as string;

    const { recordSearch } = await import('../src/services/user.service.js');
    await recordSearch(userId, 'octocat');
    await recordSearch(userId, 'octocat');

    const entries = await SearchHistory.find({ userId });
    expect(entries).toHaveLength(1);
    expect(entries[0].githubUsername).toBe('octocat');
  });
});

describe('database-backed health', () => {
  it('reports a connected database', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.data.database).toBe('connected');
  });
});
