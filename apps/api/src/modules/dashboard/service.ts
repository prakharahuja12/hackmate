import { findConflicts } from '@hackmate/shared';
import { Event, Group, Membership, Task } from '../../db/models/index.js';
import { toObjectId } from '../../db/scoped.js';

async function getUserGroupsMap(userId: string) {
  const uid = toObjectId(userId, 'userId');
  const memberships = await Membership.find({ userId: uid }).select('groupId').lean();
  const groupIds = memberships.map((m) => m.groupId);
  const groups = await Group.find({ _id: { $in: groupIds } })
    .select('name emoji color statuses')
    .lean();
  return new Map(groups.map((g) => [g._id.toString(), g]));
}

export async function getDashboardEvents(userId: string, fromIso?: string, toIso?: string) {
  const groupMap = await getUserGroupsMap(userId);
  const groupIds = Array.from(groupMap.keys()).map((id) => toObjectId(id, 'groupId'));
  if (groupIds.length === 0) return [];

  const query: Record<string, unknown> = {
    groupId: { $in: groupIds },
    deletedAt: null,
  };
  if (fromIso) query.endAt = { $gte: new Date(fromIso) };
  if (toIso) query.startAt = { $lte: new Date(toIso) };

  const events = await Event.find(query).sort({ startAt: 1 }).limit(100).lean();

  const candidates = events.map((e) => ({
    id: e._id.toString(),
    title: e.title,
    groupId: e.groupId.toString(),
    startAt: e.startAt,
    endAt: e.endAt,
    allDay: e.allDay,
    timezone: e.timezone,
    deadlines: e.deadlines.map((d) => ({ id: d.id, label: d.label, at: d.at })),
  }));

  return events.map((e) => {
    const gid = e.groupId.toString();
    const grp = groupMap.get(gid);
    const conflicts = findConflicts(
      candidates,
      {
        id: e._id.toString(),
        title: e.title,
        groupId: gid,
        startAt: e.startAt,
        endAt: e.endAt,
        allDay: e.allDay,
        timezone: e.timezone,
        deadlines: e.deadlines.map((d) => ({ id: d.id, label: d.label, at: d.at })),
      },
      { excludeId: e._id.toString(), deadlineGapMinutes: 120 },
    );

    return {
      id: e._id.toString(),
      groupId: gid,
      groupName: grp?.name ?? 'Group',
      groupEmoji: grp?.emoji ?? '🚀',
      groupColor: grp?.color ?? '#6366f1',
      title: e.title,
      statusKey: e.statusKey,
      startAt: e.startAt.toISOString(),
      endAt: e.endAt.toISOString(),
      allDay: e.allDay,
      timezone: e.timezone,
      conflicts,
    };
  });
}

export async function getDashboardDeadlines(userId: string) {
  const groupMap = await getUserGroupsMap(userId);
  const groupIds = Array.from(groupMap.keys()).map((id) => toObjectId(id, 'groupId'));
  if (groupIds.length === 0) return [];

  const now = new Date();
  const events = await Event.find({
    groupId: { $in: groupIds },
    deletedAt: null,
    'deadlines.at': { $gte: now },
  })
    .select('groupId title deadlines')
    .limit(100)
    .lean();

  const items: Array<{
    eventId: string;
    eventTitle: string;
    groupId: string;
    groupName: string;
    groupColor: string;
    deadlineId: string;
    kind: string;
    label: string;
    at: string;
  }> = [];

  for (const ev of events) {
    const gid = ev.groupId.toString();
    const grp = groupMap.get(gid);
    for (const dl of ev.deadlines) {
      if (dl.at >= now) {
        items.push({
          eventId: ev._id.toString(),
          eventTitle: ev.title,
          groupId: gid,
          groupName: grp?.name ?? 'Group',
          groupColor: grp?.color ?? '#6366f1',
          deadlineId: dl.id,
          kind: dl.kind,
          label: dl.label,
          at: dl.at.toISOString(),
        });
      }
    }
  }

  items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  return items.slice(0, 50);
}

export async function getDashboardTasks(userId: string) {
  const groupMap = await getUserGroupsMap(userId);
  const groupIds = Array.from(groupMap.keys()).map((id) => toObjectId(id, 'groupId'));
  if (groupIds.length === 0) return [];

  const uid = toObjectId(userId, 'userId');
  const tasks = await Task.find({
    groupId: { $in: groupIds },
    assigneeIds: uid,
    status: { $ne: 'done' },
  })
    .sort({ dueAt: 1 })
    .limit(50)
    .lean();

  return tasks.map((t) => {
    const gid = t.groupId.toString();
    const grp = groupMap.get(gid);
    return {
      id: t._id.toString(),
      groupId: gid,
      groupName: grp?.name ?? 'Group',
      groupColor: grp?.color ?? '#6366f1',
      title: t.title,
      status: t.status,
      dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    };
  });
}
