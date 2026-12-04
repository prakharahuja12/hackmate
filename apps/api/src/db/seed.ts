import argon2 from 'argon2';
import { connectDb, disconnectDb } from './connect.js';
import { Event, Group, Membership, Note, Task, User } from './models/index.js';

async function seed() {
  await connectDb();
  const existing = await User.findOne({ email: 'demo@hackmate.local' });
  if (existing) {
    console.log('Seed already exists (demo@hackmate.local)');
    await disconnectDb();
    return;
  }

  const passwordHash = await argon2.hash('password123', { type: argon2.argon2id });
  const alice = await User.create({
    email: 'demo@hackmate.local',
    passwordHash,
    displayName: 'Alice Demo',
    skills: ['react', 'typescript', 'ui'],
    timezone: 'UTC',
  });

  const group = await Group.create({
    name: 'Hackathon Crew',
    description: 'Weekend builders & contest team',
    emoji: '🚀',
    color: '#6366f1',
    ownerId: alice._id,
    memberCount: 1,
  });

  await Membership.create({ groupId: group._id, userId: alice._id, role: 'owner' });

  const now = Date.now();
  const ev = await Event.create({
    groupId: group._id,
    title: 'Global AI Hackathon',
    description: '48-hour buildathon for AI agents',
    categoryKey: 'hackathon',
    statusKey: 'registered',
    startAt: new Date(now + 3 * 86400_000),
    endAt: new Date(now + 5 * 86400_000),
    timezone: 'UTC',
    deadlines: [
      {
        id: 'dl_1',
        kind: 'submission',
        label: 'Devpost Submission',
        at: new Date(now + 5 * 86400_000 - 3600_000),
      },
    ],
    createdBy: alice._id,
    updatedBy: alice._id,
  });

  await Task.create({
    groupId: group._id,
    eventId: ev._id,
    title: 'Set up repo & pitch deck',
    assigneeIds: [alice._id],
    status: 'doing',
    createdBy: alice._id,
  });

  await Note.create({
    groupId: group._id,
    eventId: ev._id,
    title: 'Project Ideas',
    plainText: 'Build an AI calendar assistant for hackathon teams.',
    createdBy: alice._id,
    updatedBy: alice._id,
  });

  console.log('Seeded demo@hackmate.local / password123');
  await disconnectDb();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
