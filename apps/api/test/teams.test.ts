import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('Teams and skill suggestions (M6)', () => {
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

  it('enforces atomic capacity on concurrent team joins and suggests matching skills (T6.1, T6.2)', async () => {
    const u1 = request.agent(app);
    await u1
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'u1@example.com', password: 'password123', displayName: 'U1' });

    const u2 = request.agent(app);
    await u2
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'u2@example.com', password: 'password123', displayName: 'U2' });
    await u2
      .patch('/api/v1/me')
      .set('X-Requested-With', 'HackMate')
      .send({ skills: ['ui', 'figma'] });

    const u3 = request.agent(app);
    await u3
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'u3@example.com', password: 'password123', displayName: 'U3' });

    const gRes = await u1
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Team Crew' });
    const groupId = gRes.body.group.id as string;

    const inv = await u1
      .post(`/api/v1/groups/${groupId}/invites`)
      .set('X-Requested-With', 'HackMate')
      .send({});
    const code = inv.body.invite.code as string;

    await u2.post('/api/v1/groups/join').set('X-Requested-With', 'HackMate').send({ code });
    await u3.post('/api/v1/groups/join').set('X-Requested-With', 'HackMate').send({ code });

    const evRes = await u1
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'HackDay',
        startAt: '2026-08-01T10:00:00.000Z',
        endAt: '2026-08-02T10:00:00.000Z',
      });
    const eventId = evRes.body.event.id as string;

    const teamRes = await u1
      .post(`/api/v1/groups/${groupId}/events/${eventId}/teams`)
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Alpha', maxSize: 2, lookingForSkills: ['ui'] });
    expect(teamRes.status).toBe(201);
    const teamId = teamRes.body.team.id as string;

    // Before joining, U2 should be suggested for skill 'ui'
    const listBefore = await u1.get(`/api/v1/groups/${groupId}/events/${eventId}/teams`);
    expect(listBefore.body.teams[0].suggestions).toHaveLength(1);
    expect(listBefore.body.teams[0].suggestions[0].displayName).toBe('U2');

    // Concurrent join for 1 remaining slot
    const [j2, j3] = await Promise.all([
      u2
        .post(`/api/v1/groups/${groupId}/events/${eventId}/teams/${teamId}/join`)
        .set('X-Requested-With', 'HackMate'),
      u3
        .post(`/api/v1/groups/${groupId}/events/${eventId}/teams/${teamId}/join`)
        .set('X-Requested-With', 'HackMate'),
    ]);
    expect([j2.status, j3.status].sort()).toEqual([200, 409]);
  });
});
