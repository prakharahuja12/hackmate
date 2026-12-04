import type { MarkReadInput, NotificationPrefs, PushSubscribeInput } from '@hackmate/shared';
import { Notification, PushSubscription, User } from '../../db/models/index.js';
import { toObjectId } from '../../db/scoped.js';

export async function listNotifications(userId: string) {
  const uid = toObjectId(userId, 'userId');
  const [items, unreadCount] = await Promise.all([
    Notification.find({ userId: uid }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ userId: uid, readAt: null }),
  ]);

  return {
    items: items.map((n) => ({
      id: n._id.toString(),
      groupId: n.groupId.toString(),
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    })),
    unreadCount,
  };
}

export async function markRead(userId: string, input: MarkReadInput) {
  const uid = toObjectId(userId, 'userId');
  const now = new Date();

  if (input.all) {
    await Notification.updateMany({ userId: uid, readAt: null }, { $set: { readAt: now } });
    return;
  }

  if (input.notificationIds && input.notificationIds.length > 0) {
    const ids = input.notificationIds.map((id) => toObjectId(id, 'notificationId'));
    await Notification.updateMany(
      { _id: { $in: ids }, userId: uid, readAt: null },
      { $set: { readAt: now } },
    );
  }
}

export async function updateNotificationPrefs(userId: string, prefs: NotificationPrefs) {
  const uid = toObjectId(userId, 'userId');
  const user = await User.findByIdAndUpdate(
    uid,
    { $set: { notificationPrefs: prefs } },
    { new: true },
  ).lean();
  return user?.notificationPrefs;
}

export async function savePushSubscription(userId: string, input: PushSubscribeInput) {
  const uid = toObjectId(userId, 'userId');
  await PushSubscription.findOneAndUpdate(
    { endpoint: input.endpoint },
    { $set: { userId: uid, endpoint: input.endpoint, keys: input.keys } },
    { upsert: true },
  );
}
