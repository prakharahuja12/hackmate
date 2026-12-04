import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers.js';

interface RouteCheck {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: (groupId: string) => string;
  body?: Record<string, unknown>;
  minRole: 'member' | 'admin' | 'owner';
}

const DUMMY_ID = '507f1f77bcf86cd799439011';

export const GROUP_ROUTES: RouteCheck[] = [
  { method: 'get', path: (g) => `/api/v1/groups/${g}`, minRole: 'member' },
  { method: 'patch', path: (g) => `/api/v1/groups/${g}`, body: { name: 'X' }, minRole: 'admin' },
  { method: 'delete', path: (g) => `/api/v1/groups/${g}`, minRole: 'owner' },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/members`, minRole: 'member' },
  {
    method: 'patch',
    path: (g) => `/api/v1/groups/${g}/members/${DUMMY_ID}`,
    body: { role: 'admin' },
    minRole: 'admin',
  },
  {
    method: 'delete',
    path: (g) => `/api/v1/groups/${g}/members/${DUMMY_ID}`,
    minRole: 'admin',
  },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/leave`, minRole: 'member' },
  {
    method: 'post',
    path: (g) => `/api/v1/groups/${g}/transfer-ownership`,
    body: { newOwnerId: DUMMY_ID },
    minRole: 'owner',
  },
  {
    method: 'patch',
    path: (g) => `/api/v1/groups/${g}/mute`,
    body: { muted: true },
    minRole: 'member',
  },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/invites`, minRole: 'admin' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/invites`, body: {}, minRole: 'admin' },
  { method: 'delete', path: (g) => `/api/v1/groups/${g}/invites/${DUMMY_ID}`, minRole: 'admin' },
  {
    method: 'put',
    path: (g) => `/api/v1/groups/${g}/statuses`,
    body: { statuses: [{ key: 'to_register', label: 'To Register', color: '#64748b', order: 0 }] },
    minRole: 'admin',
  },
  {
    method: 'put',
    path: (g) => `/api/v1/groups/${g}/categories`,
    body: { categories: [{ key: 'hackathon', label: 'Hackathon', color: '#6366f1' }] },
    minRole: 'admin',
  },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/events`, minRole: 'member' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/events`, body: {}, minRole: 'member' },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}`, minRole: 'member' },
  { method: 'patch', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}`, body: {}, minRole: 'member' },
  { method: 'delete', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}`, minRole: 'member' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}/pin`, minRole: 'member' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}/bookmark`, minRole: 'member' },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/activity`, minRole: 'member' },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/tasks`, minRole: 'member' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/tasks`, body: {}, minRole: 'member' },
  { method: 'patch', path: (g) => `/api/v1/groups/${g}/tasks/${DUMMY_ID}`, body: {}, minRole: 'member' },
  { method: 'delete', path: (g) => `/api/v1/groups/${g}/tasks/${DUMMY_ID}`, minRole: 'member' },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/notes`, minRole: 'member' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/notes`, body: {}, minRole: 'member' },
  { method: 'patch', path: (g) => `/api/v1/groups/${g}/notes/${DUMMY_ID}`, body: {}, minRole: 'member' },
  { method: 'delete', path: (g) => `/api/v1/groups/${g}/notes/${DUMMY_ID}`, minRole: 'member' },
  { method: 'get', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}/teams`, minRole: 'member' },
  { method: 'post', path: (g) => `/api/v1/groups/${g}/events/${DUMMY_ID}/teams`, body: {}, minRole: 'member' },
];

describe('Route-matrix authorization test (T2.4)', () => {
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

  it('returns 404 for non-members on all group routes and 403 for members without role', async () => {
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

    const outsider = request.agent(app);
    await outsider
      .post('/api/v1/auth/signup')
      .set('X-Requested-With', 'HackMate')
      .send({ email: 'outsider@example.com', password: 'password123', displayName: 'Outsider' });

    const grp = await owner
      .post('/api/v1/groups')
      .set('X-Requested-With', 'HackMate')
      .send({ name: 'Matrix Group' });
    const groupId = grp.body.group.id as string;

    const inv = await owner
      .post(`/api/v1/groups/${groupId}/invites`)
      .set('X-Requested-With', 'HackMate')
      .send({});
    await member
      .post('/api/v1/groups/join')
      .set('X-Requested-With', 'HackMate')
      .send({ code: inv.body.invite.code });

    for (const route of GROUP_ROUTES) {
      const url = route.path(groupId);
      const outReq = outsider[route.method](url).set('X-Requested-With', 'HackMate');
      const outRes = route.body ? await outReq.send(route.body) : await outReq;
      expect(outRes.status, `Outsider ${route.method.toUpperCase()} ${url}`).toBe(404);

      if (route.minRole === 'admin' || route.minRole === 'owner') {
        const memReq = member[route.method](url).set('X-Requested-With', 'HackMate');
        const memRes = route.body ? await memReq.send(route.body) : await memReq;
        expect(memRes.status, `Member ${route.method.toUpperCase()} ${url}`).toBe(403);
      }
    }
  });
});
