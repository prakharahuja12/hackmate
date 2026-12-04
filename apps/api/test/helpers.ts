import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { Express } from 'express';
import { connectDb, disconnectDb } from '../src/db/connect.js';

export async function startTestDb() {
  const mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
  return mongod;
}

export async function stopTestDb(mongod: MongoMemoryServer) {
  await disconnectDb();
  await mongod.stop();
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export function createAgent(app: Express) {
  return request.agent(app);
}
