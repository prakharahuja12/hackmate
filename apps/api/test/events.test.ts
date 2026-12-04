import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

async function setupGroupWithTwoMembers(app: ReturnType<typeof createApp>) {
  const owner = request.agent(app);
  await owner
    .post('/api/v1/auth/signup')
    .set('X-Requested-With', 'HackMate')
    .send({ email: 'owner@example.com', password: 'password123', displayName: 'Owner' });

  const member = request.agent(app);
  await member
    .post('/api/v1/auth/signup')
    .set('X-Requested-With', 'HackMate')
    .send({ email: 'member@example.com', password: 'password123', displayName: 'Member' });

  const gRes = await owner
    .post('/api/v1/groups')
    .set('X-Requested-With', 'HackMate')
    .send({ name: 'Event Crew' });
  const groupId = gRes.body.group.id as string;

  const inv = await owner
    .post(`/api/v1/groups/${groupId}/invites`)
    .set('X-Requested-With', 'HackMate')
    .send({});
  await member
    .post('/api/v1/groups/join')
    .set('X-Requested-With', 'HackMate')
    .send({ code: inv.body.invite.code });

  return { owner, member, groupId };
}

describe('Events, statuses, submission tracker, conflicts (M3)', () => {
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

  it('enforces optimistic concurrency version check on PATCH (T3.1)', async () => {
    const { owner, groupId } = await setupGroupWithTwoMembers(app);
    const created = await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'HackMIT',
        startAt: '2026-09-10T10:00:00.000Z',
        endAt: '2026-09-12T10:00:00.000Z',
      });
    expect(created.status).toBe(201);
    const eventId = created.body.event.id as string;

    const okPatch = await owner
      .patch(`/api/v1/groups/${groupId}/events/${eventId}`)
      .set('X-Requested-With', 'HackMate')
      .send({ version: 1, title: 'HackMIT 2026' });
    expect(okPatch.status).toBe(200);
    expect(okPatch.body.event.version).toBe(2);

    const stalePatch = await owner
      .patch(`/api/v1/groups/${groupId}/events/${eventId}`)
      .set('X-Requested-With', 'HackMate')
      .send({ version: 1, title: 'Stale' });
    expect(stalePatch.status).toBe(409);
    expect(stalePatch.body.error.details.current.version).toBe(2);
  });

  it('blocks deleting an in-use status until reassignMap is provided (T3.2)', async () => {
    const { owner, groupId } = await setupGroupWithTwoMembers(app);
    await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'ETHGlobal',
        statusKey: 'registered',
        startAt: '2026-10-01T10:00:00.000Z',
        endAt: '2026-10-03T10:00:00.000Z',
      });

    const failPut = await owner
      .put(`/api/v1/groups/${groupId}/statuses`)
      .set('X-Requested-With', 'HackMate')
      .send({
        statuses: [{ key: 'to_register', label: 'To Register', color: '#64748b', order: 0 }],
      });
    expect(failPut.status).toBe(409);

    const okPut = await owner
      .put(`/api/v1/groups/${groupId}/statuses`)
      .set('X-Requested-With', 'HackMate')
      .send({
        statuses: [{ key: 'to_register', label: 'To Register', color: '#64748b', order: 0 }],
        reassignMap: { registered: 'to_register' },
      });
    expect(okPut.status).toBe(200);
  });

  it('rejects javascript: links and supports concurrent checklist toggles (T3.6)', async () => {
    const { owner, member, groupId } = await setupGroupWithTwoMembers(app);
    const created = await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Buildathon',
        startAt: '2026-11-01T10:00:00.000Z',
        endAt: '2026-11-02T10:00:00.000Z',
      });
    const eventId = created.body.event.id as string;

    const badLink = await owner
      .post(`/api/v1/groups/${groupId}/events/${eventId}/submission/links`)
      .set('X-Requested-With', 'HackMate')
      .send({ kind: 'demo', label: 'Bad', url: 'javascript:alert(1)' });
    expect(badLink.status).toBe(400);

    const goodLink = await owner
      .post(`/api/v1/groups/${groupId}/events/${eventId}/submission/links`)
      .set('X-Requested-With', 'HackMate')
      .send({ kind: 'repo', label: 'GitHub', url: 'https://github.com/org/repo' });
    expect(goodLink.status).toBe(201);

    const [t1, t2] = await Promise.all([
      owner
        .patch(`/api/v1/groups/${groupId}/events/${eventId}/submission/checklist/chk_1`)
        .set('X-Requested-With', 'HackMate')
        .send({ done: true }),
      member
        .patch(`/api/v1/groups/${groupId}/events/${eventId}/submission/checklist/chk_2`)
        .set('X-Requested-With', 'HackMate')
        .send({ done: true }),
    ]);
    expect(t1.status).toBe(200);
    expect(t2.status).toBe(200);

    const finalEv = await owner.get(`/api/v1/groups/${groupId}/events/${eventId}`);
    const checklist = finalEv.body.event.submission.checklist as Array<{
      id: string;
      done: boolean;
    }>;
    expect(checklist.find((c) => c.id === 'chk_1')?.done).toBe(true);
    expect(checklist.find((c) => c.id === 'chk_2')?.done).toBe(true);
  });

  it('returns non-blocking overlap conflicts on create and still saves (T3.7)', async () => {
    const { owner, groupId } = await setupGroupWithTwoMembers(app);
    await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Event 1',
        startAt: '2026-12-10T10:00:00.000Z',
        endAt: '2026-12-10T16:00:00.000Z',
      });

    const second = await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Event 2',
        startAt: '2026-12-10T14:00:00.000Z',
        endAt: '2026-12-10T18:00:00.000Z',
      });
    expect(second.status).toBe(201);
    expect(second.body.conflicts).toHaveLength(1);
    expect(second.body.conflicts[0].kind).toBe('time_overlap');
  });
});
