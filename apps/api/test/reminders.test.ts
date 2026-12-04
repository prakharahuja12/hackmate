import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Notification, ReminderJob } from '../src/db/models/index.js';
import { runReminderTick } from '../src/jobs/reminders.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('Notifications and Smart Reminders (M7)', () => {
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

  it('claims reminder atomically across two scheduler instances and suppresses by status (T7.2, T7.3, T7.4)', async () => {
    const owner = request.agent(app);
    const uRes = await owner
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'owner@example.com', password: 'password123', displayName: 'Owner' });
    const userId = uRes.body.user.id as string;

    const grp = await owner
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Reminder Group' });
    const groupId = grp.body.group.id as string;

    const startAt = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const endAt = new Date(Date.now() + 26 * 3600 * 1000).toISOString();
    const regDeadline = new Date(Date.now() + 90 * 60 * 1000).toISOString();

    const evRes = await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'HackNotify',
        statusKey: 'to_register',
        startAt,
        endAt,
        deadlines: [{ id: 'd1', kind: 'registration', label: 'Reg', at: regDeadline }],
      });
    const eventId = evRes.body.event.id as string;

    // Jobs should exist
    const jobs = await ReminderJob.find({ eventId, status: 'pending' }).lean();
    expect(jobs.length).toBeGreaterThan(0);

    // Fire at 1h before startAt (which is past 60m offset for both startAt and regDeadline)
    const fireTime = new Date(new Date(startAt).getTime() - 59 * 60 * 1000);

    // Two concurrent scheduler ticks
    await Promise.all([
      runReminderTick({ now: fireTime, instanceId: 'inst_A', graceMinutes: 120 }),
      runReminderTick({ now: fireTime, instanceId: 'inst_B', graceMinutes: 120 }),
    ]);

    const notifs = await Notification.find({ userId }).lean();
    // DedupeKey guarantees at most 1 notification per (userId, dedupeKey)
    const keys = notifs.map((n) => n.dedupeKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(notifs.length).toBeGreaterThanOrEqual(1);

    // Now test smart suppression: change status to 'registered' and add a new registration deadline
    const reg2 = new Date(Date.now() + 5 * 3600 * 1000).toISOString();
    await owner
      .patch(`/api/v1/groups/${groupId}/events/${eventId}`)
      .set('X-Requested-With', 'HackMate')
      .send({
        version: 1,
        statusKey: 'registered',
        deadlines: [{ id: 'd2', kind: 'registration', label: 'Reg2', at: reg2 }],
      });

    const fireReg2 = new Date(new Date(reg2).getTime() - 55 * 60 * 1000);
    await runReminderTick({ now: fireReg2, instanceId: 'inst_A', graceMinutes: 120 });
    const reg2Notif = await Notification.findOne({
      userId,
      dedupeKey: `${eventId}:d2:60`,
    }).lean();
    expect(reg2Notif).toBeNull();
  });
});
