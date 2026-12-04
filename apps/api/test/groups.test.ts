import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

async function signupAgent(app: ReturnType<typeof createApp>, email: string, name: string) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/v1/auth/signup')
    .set('X-Requested-With', 'HackMate')
    .send({ email, password: 'password123', displayName: name });
  expect(res.status).toBe(201);
  return { agent, userId: res.body.user.id as string };
}

describe('Groups, invites, and access control (M2)', () => {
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

  it('returns 404 for non-members on group endpoints (T2.1)', async () => {
    const owner = await signupAgent(app, 'owner@example.com', 'Owner');
    const outsider = await signupAgent(app, 'outsider@example.com', 'Outsider');

    const createRes = await owner.agent
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Hack Club' });
    expect(createRes.status).toBe(201);
    const groupId = createRes.body.group.id;

    const getRes = await outsider.agent.get(`/api/v1/groups/${groupId}`);
    expect(getRes.status).toBe(404);
  });

  it('enforces maxUses=1 atomically under concurrent joins (T2.2)', async () => {
    const owner = await signupAgent(app, 'owner@example.com', 'Owner');
    const u1 = await signupAgent(app, 'u1@example.com', 'User1');
    const u2 = await signupAgent(app, 'u2@example.com', 'User2');

    const groupRes = await owner.agent
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Concurrent Group' });
    const groupId = groupRes.body.group.id;

    const invRes = await owner.agent
      .post(`/api/v1/groups/${groupId}/invites`)
      .set('X-Requested-With', 'HackMate')
      .send({ maxUses: 1 });
    expect(invRes.status).toBe(201);
    const code = invRes.body.invite.code as string;

    const [r1, r2] = await Promise.all([
      u1.agent
        .post('/api/v1/groups/join')
        .set('X-Requested-With', 'HackMate')
        .send({ code }),
      u2.agent
        .post('/api/v1/groups/join')
        .set('X-Requested-With', 'HackMate')
        .send({ code }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 400]);
  });

  it('blocks sole owner from leaving until ownership is transferred (T2.5)', async () => {
    const owner = await signupAgent(app, 'owner@example.com', 'Owner');
    const member = await signupAgent(app, 'member@example.com', 'Member');

    const groupRes = await owner.agent
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Transfer Group' });
    const groupId = groupRes.body.group.id;

    const invRes = await owner.agent
      .post(`/api/v1/groups/${groupId}/invites`)
      .set('X-Requested-With', 'HackMate')
      .send({});
    await member.agent
      .post('/api/v1/groups/join')
      .set('X-Requested-With', 'HackMate')
      .send({ code: invRes.body.invite.code });

    const leaveFail = await owner.agent
      .post(`/api/v1/groups/${groupId}/leave`)
      .set('X-Requested-With', 'HackMate');
    expect(leaveFail.status).toBe(409);

    const transferRes = await owner.agent
      .post(`/api/v1/groups/${groupId}/transfer-ownership`)
      .set('X-Requested-With', 'HackMate')
      .send({ newOwnerId: member.userId });
    expect(transferRes.status).toBe(200);

    const leaveOk = await owner.agent
      .post(`/api/v1/groups/${groupId}/leave`)
      .set('X-Requested-With', 'HackMate');
    expect(leaveOk.status).toBe(204);
  });
});
