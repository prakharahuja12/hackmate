import mongoose from 'mongoose';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';

let memoryServer: { stop: () => Promise<unknown> } | null = null;

export async function connectDb(uriOverride?: string): Promise<typeof mongoose> {
  const env = getEnv();
  const targetUri = uriOverride ?? env.MONGODB_URI;

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: env.NODE_ENV === 'production' ? 10000 : 2500,
    });
    logger.info('Connected to MongoDB');
    return mongoose;
  } catch (err) {
    if (env.NODE_ENV === 'development' && !uriOverride) {
      logger.warn('Local MongoDB unreachable in development; starting mongodb-memory-server fallback');
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const server = await MongoMemoryServer.create();
      memoryServer = server;
      await mongoose.connect(server.getUri());
      logger.info('Connected to in-memory MongoDB (development fallback)');
      return mongoose;
    }
    throw err;
  }
}

export async function disconnectDb(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
