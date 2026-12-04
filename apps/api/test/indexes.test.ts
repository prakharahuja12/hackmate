import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../src/db/connect.js';
import {
  Activity,
  Event,
  EventUserState,
  Group,
  Invite,
  Membership,
  Note,
  Notification,
  PushSubscription,
  RefreshToken,
  ReminderJob,
  Task,
  Team,
  TeamMember,
  User,
} from '../src/db/models/index.js';

describe('Mongoose model indexes (T0.6)', () => {
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDb(mongod.getUri());
    const models = [
      User,
      RefreshToken,
      Group,
      Membership,
      Invite,
      Event,
      EventUserState,
      Task,
      Note,
      Team,
      TeamMember,
      Activity,
      Notification,
      ReminderJob,
      PushSubscription,
    ];
    await Promise.all(models.map((m) => m.syncIndexes()));
  });

  afterAll(async () => {
    await disconnectDb();
    await mongod.stop();
  });

  it('creates all required indexes from analysis §8', async () => {
    const userIdx = await User.collection.indexes();
    expect(userIdx.some((i) => i.key.email === 1 && i.unique)).toBe(true);

    const refreshIdx = await RefreshToken.collection.indexes();
    expect(refreshIdx.some((i) => i.key.tokenHash === 1 && i.unique)).toBe(true);
    expect(refreshIdx.some((i) => i.key.expiresAt === 1 && i.expireAfterSeconds === 0)).toBe(true);

    const membershipIdx = await Membership.collection.indexes();
    expect(membershipIdx.some((i) => i.key.groupId === 1 && i.key.userId === 1 && i.unique)).toBe(true);
    expect(membershipIdx.some((i) => i.key.userId === 1)).toBe(true);

    const inviteIdx = await Invite.collection.indexes();
    expect(inviteIdx.some((i) => i.key.code === 1 && i.unique)).toBe(true);

    const eventIdx = await Event.collection.indexes();
    expect(eventIdx.some((i) => i.key.groupId === 1 && i.key.deletedAt === 1 && i.key.startAt === 1)).toBe(true);
    expect(eventIdx.some((i) => i.key.groupId === 1 && i.key.pinned === 1)).toBe(true);
    expect(eventIdx.some((i) => i.key.groupId === 1 && i.key['deadlines.at'] === 1)).toBe(true);

    const eusIdx = await EventUserState.collection.indexes();
    expect(eusIdx.some((i) => i.key.userId === 1 && i.key.eventId === 1 && i.unique)).toBe(true);

    const taskIdx = await Task.collection.indexes();
    expect(taskIdx.some((i) => i.key.groupId === 1 && i.key.status === 1 && i.key.dueAt === 1)).toBe(true);
    expect(taskIdx.some((i) => i.key.assigneeIds === 1 && i.key.dueAt === 1)).toBe(true);

    const noteIdx = await Note.collection.indexes();
    expect(noteIdx.some((i) => i.key.groupId === 1 && i.key.pinned === 1 && i.key.updatedAt === -1)).toBe(true);
    expect(noteIdx.some((i) => i.key._fts === 'text')).toBe(true);

    const tmIdx = await TeamMember.collection.indexes();
    expect(tmIdx.some((i) => i.key.eventId === 1 && i.key.userId === 1 && i.unique)).toBe(true);

    const notifIdx = await Notification.collection.indexes();
    expect(notifIdx.some((i) => i.key.userId === 1 && i.key.dedupeKey === 1 && i.unique)).toBe(true);

    const remIdx = await ReminderJob.collection.indexes();
    expect(remIdx.some((i) => i.key.dedupeKey === 1 && i.unique)).toBe(true);
    expect(remIdx.some((i) => i.key.status === 1 && i.key.fireAt === 1)).toBe(true);

    const pushIdx = await PushSubscription.collection.indexes();
    expect(pushIdx.some((i) => i.key.endpoint === 1 && i.unique)).toBe(true);
  });
});
