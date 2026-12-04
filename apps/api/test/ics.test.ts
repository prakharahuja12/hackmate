import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

describe('ICS Export and Tokenized Feed (M9)', () => {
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

  it('exports valid VCALENDAR with events and deadlines via tokenized URL (T9.4)', async () => {
    const owner = request.agent(app);
    await owner
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'owner@example.com', password: 'password123', displayName: 'Owner' });

    const grp = await owner
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'ICS Group' });
    const groupId = grp.body.group.id as string;

    await owner
      .post(`/api/v1/groups/${groupId}/events`)
      .set('X-Requested-With', 'HackMate')
      .send({
        title: 'HackICS',
        startAt: '2026-11-10T10:00:00.000Z',
        endAt: '2026-11-12T10:00:00.000Z',
        deadlines: [
          {
            id: 'd1',
            kind: 'submission',
            label: 'Final Submit',
            at: '2026-11-12T09:00:00.000Z',
          },
        ],
      });

    const tokRes = await owner
      .post(`/api/v1/groups/${groupId}/ics-token`)
      .set('X-Requested-With', 'HackMate');
    expect(tokRes.status).toBe(200);
    const token = tokRes.body.token as string;

    // Unauthenticated calendar app fetches via token
    const icsRes = await request(app).get(`/api/v1/groups/${groupId}/calendar.ics?token=${token}`);
    expect(icsRes.status).toBe(200);
    expect(icsRes.headers['content-type']).toContain('text/calendar');
    expect(icsRes.text).toContain('BEGIN:VCALENDAR');
    expect(icsRes.text).toContain('HackICS');
    expect(icsRes.text).toContain('[Deadline] HackICS: Final Submit');
  });
});
