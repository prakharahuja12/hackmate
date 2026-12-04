import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/db/connect.js';

describe('Health endpoint (T0.2)', () => {
  const app = createApp();
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
  });

  afterAll(async () => {
    await disconnectDb();
    await mongod.stop();
  });

  it('returns 503 with db:false when Mongo is disconnected', async () => {
    await disconnectDb();
    const res = await request(app).get('/api/v1/healthz');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, api: true, db: false });
  });

  it('returns 200 with db:true when Mongo is connected', async () => {
    await connectDb(mongod.getUri());
    const res = await request(app).get('/api/v1/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, api: true, db: true });
  });
});
