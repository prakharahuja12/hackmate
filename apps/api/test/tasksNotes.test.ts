import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('Tasks and Notes (M5)', () => {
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

  it('rejects non-member assigneeId on task creation (T5.1)', async () => {
    const owner = request.agent(app);
    await owner
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'owner@example.com', password: 'password123', displayName: 'Owner' });

    const outsider = request.agent(app);
    const outRes = await outsider
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'out@example.com', password: 'password123', displayName: 'Out' });
    const outsiderId = outRes.body.user.id as string;

    const grp = await owner
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Task Group' });
    const groupId = grp.body.group.id as string;

    const taskFail = await owner
      .post(`/api/v1/groups/${groupId}/tasks`)
      .set('X-Requested-With', 'HackMate')
      .send({ title: 'Build UI', assigneeIds: [outsiderId] });
    expect(taskFail.status).toBe(400);
    expect(taskFail.body.error.code).toBe('INVALID_ASSIGNEE');
  });

  it('searches notes by title/plainText and enforces version check (T5.2)', async () => {
    const owner = request.agent(app);
    await owner
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'owner@example.com', password: 'password123', displayName: 'Owner' });

    const grp = await owner
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Note Group' });
    const groupId = grp.body.group.id as string;

    const n1 = await owner
      .post(`/api/v1/groups/${groupId}/notes`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Hackathon Brainstorm',
        plainText: 'Great AI idea for healthcare',
        content: { type: 'doc', content: [] },
      });
    expect(n1.status).toBe(201);
    const noteId = n1.body.note.id as string;

    const searchRes = await owner.get(`/api/v1/groups/${groupId}/notes?q=idea`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);

    const patchOk = await owner
      .patch(`/api/v1/groups/${groupId}/notes/${noteId}`)
      .set('X-Requested-With', 'HackMate')
      .send({ version: 1, title: 'Updated Title' });
    expect(patchOk.status).toBe(200);

    const patchStale = await owner
      .patch(`/api/v1/groups/${groupId}/notes/${noteId}`)
      .set('X-Requested-With', 'HackMate')
      .send({ version: 1, title: 'Stale' });
    expect(patchStale.status).toBe(409);
  });
});
