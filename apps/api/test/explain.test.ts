import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Event, Membership, Task } from '../src/db/models/index.js';
import { startTestDb, stopTestDb } from './helpers.js';

function hasIxScan(plan: Record<string, unknown>): boolean {
  if (plan.stage === 'IXSCAN') return true;
  if (plan.inputStage) return hasIxScan(plan.inputStage as Record<string, unknown>);
  if (Array.isArray(plan.inputStages)) {
    return (plan.inputStages as Record<string, unknown>[]).some(hasIxScan);
  }
  return false;
}

describe('Hot query index usage (T10.1)', () => {
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await startTestDb();
    await Promise.all([Event.syncIndexes(), Task.syncIndexes(), Membership.syncIndexes()]);
  });

  afterAll(async () => {
    await stopTestDb(mongod);
  });

  it('uses IXSCAN (never COLLSCAN) for hot event, task, and membership queries', async () => {
    const gid = new mongoose.Types.ObjectId();
    const uid = new mongoose.Types.ObjectId();

    const evExplain = (await Event.find({
      groupId: gid,
      deletedAt: null,
      startAt: { $gte: new Date() },
    }).explain('executionStats')) as unknown as {
      queryPlanner: { winningPlan: Record<string, unknown> };
    };
    expect(hasIxScan(evExplain.queryPlanner.winningPlan)).toBe(true);

    const taskExplain = (await Task.find({
      groupId: gid,
      status: 'todo',
      dueAt: { $lte: new Date() },
    }).explain('executionStats')) as unknown as {
      queryPlanner: { winningPlan: Record<string, unknown> };
    };
    expect(hasIxScan(taskExplain.queryPlanner.winningPlan)).toBe(true);

    const memExplain = (await Membership.find({ userId: uid }).explain(
      'executionStats',
    )) as unknown as {
      queryPlanner: { winningPlan: Record<string, unknown> };
    };
    expect(hasIxScan(memExplain.queryPlanner.winningPlan)).toBe(true);
  });
});
