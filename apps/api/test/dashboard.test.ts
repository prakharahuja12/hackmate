import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('All Groups Dashboard (M8)', () => {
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

  it('merges viewer groups, detects cross-group conflicts, and excludes non-member groups (T8.1)', async () => {
    const u1 = request.agent(app);
    await u1
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'u1@example.com', password: 'password123', displayName: 'U1' });

    const outsider = request.agent(app);
    await outsider
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'out@example.com', password: 'password123', displayName: 'Out' });

    const gA = (
      await u1.post('/api/v1/groups').set('X-Requested-With', 'HackMate').send({ name: 'Group A' })
    ).body.group.id as string;
    const gB = (
      await u1.post('/api/v1/groups').set('X-Requested-With', 'HackMate').send({ name: 'Group B' })
    ).body.group.id as string;
    const gC = (
      await outsider
        .post('/api/v1/groups')
        .set('X-Requested-With', 'HackMate')
        .send({ name: 'Group C' })
    ).body.group.id as string;

    await u1
      .post(`/api/v1/groups/${gA}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Event A',
        startAt: '2026-10-10T10:00:00.000Z',
        endAt: '2026-10-10T14:00:00.000Z',
      });

    await u1
      .post(`/api/v1/groups/${gB}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Event B',
        startAt: '2026-10-10T12:00:00.000Z',
        endAt: '2026-10-10T16:00:00.000Z',
      });

    // Outsider creates overlapping event in Group C
    await outsider
      .post(`/api/v1/groups/${gC}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'Secret Event C',
        startAt: '2026-10-10T12:00:00.000Z',
        endAt: '2026-10-10T16:00:00.000Z',
      });

    const dashRes = await u1.get('/api/v1/dashboard/events');
    expect(dashRes.status).toBe(200);
    const events = dashRes.body.events as Array<{
      title: string;
      conflicts: Array<{ title: string }>;
    }>;
    expect(events).toHaveLength(2);
    expect(events.some((e) => e.title === 'Secret Event C')).toBe(false);
    expect(events[0]?.conflicts).toHaveLength(1);
    expect(events[0]?.conflicts[0]?.title).toBe('Event B');
  });
});
