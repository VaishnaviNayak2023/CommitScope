import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { signToken } from '../src/utils/authToken.js';

describe('API behaviour without a database connection', () => {
  it('reports a healthy API with a disconnected database', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.database).toBe('disconnected');
    expect(response.body.data.environment).toBe('test');
    expect(typeof response.body.data.uptimeSeconds).toBe('number');
  });

  it('redirects /health to /api/health', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(307);
    expect(response.headers.location).toBe('/api/health');
  });

  it('returns a structured 404 for unknown API routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: 'ROUTE_NOT_FOUND' },
    });
  });

  it('validates GitHub usernames before calling upstream services', async () => {
    const response = await request(app).get('/api/github/-bad-name/profile');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[0].path).toBe('username');
  });

  it('requires authentication for account routes', async () => {
    const response = await request(app).get('/api/users/saved');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 503 DATABASE_UNAVAILABLE for account routes when MongoDB is down', async () => {
    const token = signToken('0123456789abcdef01234567');
    const response = await request(app)
      .get('/api/users/saved')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('returns 503 instead of crashing when registration cannot reach MongoDB', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'analytical1',
    });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('still validates malformed registration input before touching the database', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.error.details)).toBe(true);
  });
});
