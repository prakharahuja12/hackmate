import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('Account deletion (T10.3)', () => {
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

  it('blocks deleting an owner until ownership is transferred, then anonymizes account', async () => {
    const owner = request.agent(app);
    await owner
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'owner@example.com', password: 'password123', displayName: 'Owner' });

    const member = request.agent(app);
    const memRes = await member
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'mem@example.com', password: 'password123', displayName: 'Mem' });

    const grp = await owner
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Delete Test' });
    const groupId = grp.body.group.id as string;

    const inv = await owner
      .post(`/api/v1/groups/${groupId}/invites`)
      .set('X-Requested-With', 'HackMate')
      .send({});
    await member
      .post('/api/v1/groups/join')
      .set('X-Requested-With', 'HackMate')
      .send({ code: inv.body.invite.code });

    const blocked = await owner
      .delete('/api/v1/me')
      .set('X-Requested-With', 'HackMate');
    expect(blocked.status).toBe(409);

    await owner
      .post(`/api/v1/groups/${groupId}/transfer-ownership`)
      .set('X-Requested-With', 'HackMate')
      .send({ newOwnerId: memRes.body.user.id });

    const deleted = await owner
      .delete('/api/v1/me')
      .set('X-Requested-With', 'HackMate');
    expect(deleted.status).toBe(204);

    // Login fails after deletion
    const loginAfter = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'owner@example.com', password: 'password123' });
    expect(loginAfter.status).toBe(401);
  });
});
