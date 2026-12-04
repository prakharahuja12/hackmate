import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('Auth, security middleware, and profile (M1)', () => {
  const app = createApp();
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb(mongod);
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('rejects mutations without X-Requested-With CSRF header (T1.2)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.com', password: 'password123' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_MISSING_HEADER');
  });

  it('rejects $ne NoSQL injection in body with 400 (T1.2)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'HackMate')
      .send({ email: { $ne: null }, password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('supports signup, refresh rotation, reuse detection, logout (T1.1)', async () => {
    const signupRes = await request(app)
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({
        email: 'Alice@Example.com',
        password: 'supersecretpassword',
        displayName: 'Alice',
      });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user.email).toBe('alice@example.com');

    const cookies1 = signupRes.headers['set-cookie'] as unknown as string[];
    const refreshCookie1 = cookies1.find((c) => c.startsWith('hm_refresh='))!;
    expect(refreshCookie1).toBeTruthy();

    // Rotate once
    const refreshRes1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Requested-With', 'HackMate')
      .set('Cookie', [refreshCookie1]);
    expect(refreshRes1.status).toBe(200);
    const cookies2 = refreshRes1.headers['set-cookie'] as unknown as string[];
    const refreshCookie2 = cookies2.find((c) => c.startsWith('hm_refresh='))!;

    // Replay old refreshCookie1 -> reuse detected -> 401 and family revoked
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Requested-With', 'HackMate')
      .set('Cookie', [refreshCookie1]);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_REUSE');

    // Now even refreshCookie2 is revoked because family was revoked
    const afterRevokeRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Requested-With', 'HackMate')
      .set('Cookie', [refreshCookie2]);
    expect(afterRevokeRes.status).toBe(401);
  });

  it('updates profile with normalized skills and changes password (T1.4)', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({
        email: 'bob@example.com',
        password: 'password123',
        displayName: 'Bob',
      });

    const patchRes = await agent
      .patch('/api/v1/me')
      .set('X-Requested-With', 'HackMate')
      .send({
        displayName: 'Bobby',
        bio: 'Full-stack hacker',
        timezone: 'Asia/Kolkata',
        skills: [' React ', 'PYTHON', 'react', 'TypeScript'],
        themePref: 'dark',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.displayName).toBe('Bobby');
    expect(patchRes.body.user.skills).toEqual(['react', 'python', 'typescript']);
    expect(patchRes.body.user.themePref).toBe('dark');

    const pwRes = await agent
      .post('/api/v1/me/password')
      .set('X-Requested-With', 'HackMate')
      .send({
        currentPassword: 'password123',
        newPassword: 'newpassword456',
      });
    expect(pwRes.status).toBe(204);

    // Login with new password succeeds
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'bob@example.com', password: 'newpassword456' });
    expect(loginRes.status).toBe(200);
  });
});
