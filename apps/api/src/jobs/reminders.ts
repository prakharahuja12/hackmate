import nodemailer from 'nodemailer';
import webpush from 'web-push';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  Event,
  Group,
  Membership,
  Notification,
  PushSubscription,
  ReminderJob,
  User,
} from '../db/models/index.js';
import { emitToUser } from '../realtime/emit.js';

export function shouldSuppressReminder(jobKind: string, statusKey: string): boolean {
  if (statusKey === 'completed') return true;
  if (jobKind === 'registration' && statusKey !== 'to_register') return true;
  if (
    jobKind === 'submission' &&
    ['submitted', 'results_awaited', 'completed'].includes(statusKey)
  ) {
    return true;
  }
  return false;
}

export async function syncEventReminderJobs(eventId: string, now = new Date()): Promise<void> {
  const ev = await Event.findById(eventId).lean();
  if (!ev || ev.deletedAt) {
    await ReminderJob.updateMany(
      { eventId, status: 'pending' },
      { $set: { status: 'cancelled' } },
    );
    return;
  }

  const group = await Group.findById(ev.groupId).select('reminderOffsets').lean();
  const offsets = group?.reminderOffsets ?? [10080, 1440, 60];
  const graceMs = getEnv().REMINDER_GRACE_MINUTES * 60_000;

  const targets: Array<{ deadlineId: string | null; kind: string; at: Date }> = [
    { deadlineId: null, kind: 'event_start', at: ev.startAt },
    ...ev.deadlines.map((d) => ({
      deadlineId: d.id,
      kind: d.kind,
      at: d.at,
    })),
  ];

  const validDedupeKeys = new Set<string>();

  for (const t of targets) {
    for (const offset of offsets) {
      const fireAt = new Date(t.at.getTime() - offset * 60_000);
      if (now.getTime() - fireAt.getTime() > graceMs) {
        continue;
      }
      const dedupeKey = `${ev._id.toString()}:${t.deadlineId ?? 'start'}:${offset}`;
      validDedupeKeys.add(dedupeKey);

      await ReminderJob.findOneAndUpdate(
        { dedupeKey },
        {
          $setOnInsert: {
            groupId: ev.groupId,
            eventId: ev._id,
            deadlineId: t.deadlineId,
            kind: t.kind,
            offsetMinutes: offset,
            fireAt,
            status: 'pending',
            dedupeKey,
          },
        },
        { upsert: true },
      );
    }
  }

  // Cancel any pending jobs for this event that no longer match current dates/deadlines
  await ReminderJob.updateMany(
    {
      eventId: ev._id,
      status: 'pending',
      dedupeKey: { $nin: Array.from(validDedupeKeys) },
    },
    { $set: { status: 'cancelled' } },
  );
}

async function sendOptionalExternalChannels(
  user: { _id: { toString(): string }; email: string; notificationPrefs?: { email?: boolean; push?: boolean } },
  title: string,
  body: string,
  link: string,
) {
  const env = getEnv();

  if (env.SMTP_URL && user.notificationPrefs?.email) {
    try {
      const transporter = nodemailer.createTransport(env.SMTP_URL);
      await transporter.sendMail({
        from: env.EMAIL_FROM,
        to: user.email,
        subject: `[HackMate] ${title}`,
        text: `${body}\n\n${env.APP_ORIGIN}${link}`,
      });
    } catch (err) {
      logger.warn({ err }, 'Email reminder delivery failed');
    }
  }

  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && user.notificationPrefs?.push) {
    try {
      webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
      const subs = await PushSubscription.find({ userId: user._id }).lean();
      for (const s of subs) {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: s.keys as { p256dh: string; auth: string } },
          JSON.stringify({ title, body, link }),
        );
      }
    } catch (err) {
      logger.warn({ err }, 'Web Push reminder delivery failed');
    }
  }
}

export async function runReminderTick(options?: {
  now?: Date;
  instanceId?: string;
  graceMinutes?: number;
}): Promise<number> {
  const now = options?.now ?? new Date();
  const instanceId = options?.instanceId ?? `inst_${process.pid}`;
  const graceMs = (options?.graceMinutes ?? getEnv().REMINDER_GRACE_MINUTES) * 60_000;

  // Reclaim stale claimed jobs older than 5 minutes
  await ReminderJob.updateMany(
    { status: 'claimed', claimedAt: { $lt: new Date(now.getTime() - 5 * 60_000) } },
    { $set: { status: 'pending', claimedAt: null, claimedBy: null } },
  );

  let processed = 0;

  while (true) {
    const job = await ReminderJob.findOneAndUpdate(
      { status: 'pending', fireAt: { $lte: now } },
      { $set: { status: 'claimed', claimedAt: now, claimedBy: instanceId } },
      { sort: { fireAt: 1 }, new: true },
    );

    if (!job) break;
    processed += 1;

    if (now.getTime() - job.fireAt.getTime() > graceMs) {
      await ReminderJob.updateOne({ _id: job._id }, { $set: { status: 'cancelled' } });
      continue;
    }

    const ev = await Event.findById(job.eventId).lean();
    if (!ev || ev.deletedAt || shouldSuppressReminder(job.kind, ev.statusKey)) {
      await ReminderJob.updateOne({ _id: job._id }, { $set: { status: 'cancelled' } });
      continue;
    }

    const memberships = await Membership.find({ groupId: job.groupId }).lean();
    const userIds = memberships.map((m) => m.userId);
    const users = await User.find({ _id: { $in: userIds }, deletedAt: null }).lean();
    const memMap = new Map(memberships.map((m) => [m.userId.toString(), m]));

    const title = `Reminder: ${ev.title}`;
    const body =
      job.kind === 'event_start'
        ? `${ev.title} starts in ${job.offsetMinutes} minutes`
        : `${ev.title} (${job.kind} deadline) in ${job.offsetMinutes} minutes`;
    const link = `/g/${job.groupId.toString()}`;

    for (const u of users) {
      const mem = memMap.get(u._id.toString());
      if (mem?.muted) continue;
      if (u.notificationPrefs && u.notificationPrefs.inApp === false) continue;

      try {
        await Notification.create({
          userId: u._id,
          groupId: job.groupId,
          type: 'reminder',
          title,
          body,
          link,
          dedupeKey: job.dedupeKey,
        });
        emitToUser(u._id.toString(), {
          type: 'notification:new',
          groupId: job.groupId.toString(),
          entityId: ev._id.toString(),
        });
      } catch (err: unknown) {
        // Ignore E11000 duplicate key
        if (
          typeof err !== 'object' ||
          err === null ||
          !('code' in err) ||
          (err as { code: number }).code !== 11000
        ) {
          throw err;
        }
      }

      await sendOptionalExternalChannels(u, title, body, link);
    }

    await ReminderJob.updateOne({ _id: job._id }, { $set: { status: 'sent' } });
  }

  return processed;
}
