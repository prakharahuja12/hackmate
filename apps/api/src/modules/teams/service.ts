import {
  canDeleteEntity,
  type CreateTeamInput,
  type GroupRole,
} from '@hackmate/shared';
import { Event, Membership, Team, TeamMember, User } from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';
import { emitToGroup } from '../../realtime/emit.js';
import { recordActivity } from '../activity/service.js';

export async function listTeams(groupId: string, eventId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');

  const [teams, teamMembers, memberships] = await Promise.all([
    Team.find(scopedFilter(gid, { eventId: eid })).sort({ createdAt: 1 }).lean(),
    TeamMember.find(scopedFilter(gid, { eventId: eid })).lean(),
    Membership.find({ groupId: gid }).select('userId').lean(),
  ]);

  const userIds = memberships.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds }, deletedAt: null })
    .select('displayName avatarColor skills')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));
  const inTeamUserIds = new Set(teamMembers.map((tm) => tm.userId.toString()));

  const serializedTeams = teams.map((t) => {
    const members = teamMembers
      .filter((tm) => tm.teamId.toString() === t._id.toString())
      .map((tm) => {
        const u = userMap.get(tm.userId.toString());
        return {
          userId: tm.userId.toString(),
          displayName: u?.displayName ?? 'Member',
          avatarColor: u?.avatarColor ?? '#64748b',
          skills: u?.skills ?? [],
        };
      });

    const wanted = new Set(t.lookingForSkills ?? []);
    const suggestions =
      wanted.size === 0
        ? []
        : users
            .filter(
              (u) =>
                !inTeamUserIds.has(u._id.toString()) &&
                (u.skills ?? []).some((s) => wanted.has(s)),
            )
            .map((u) => ({
              userId: u._id.toString(),
              displayName: u.displayName,
              avatarColor: u.avatarColor,
              matchingSkills: (u.skills ?? []).filter((s) => wanted.has(s)),
            }));

    return {
      id: t._id.toString(),
      groupId: t.groupId.toString(),
      eventId: t.eventId.toString(),
      name: t.name,
      description: t.description,
      maxSize: t.maxSize,
      memberCount: t.memberCount,
      lookingForSkills: t.lookingForSkills,
      createdBy: t.createdBy.toString(),
      members,
      suggestions,
    };
  });

  return serializedTeams;
}

export async function createTeam(
  groupId: string,
  eventId: string,
  userId: string,
  input: CreateTeamInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const uid = toObjectId(userId, 'userId');

  const evExists = await Event.exists(scopedFilter(gid, { _id: eid, deletedAt: null }));
  if (!evExists) throw new AppError(404, 'NOT_FOUND', 'Event not found');

  const already = await TeamMember.exists({ eventId: eid, userId: uid });
  if (already) {
    throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already in a team for this event');
  }

  const team = await Team.create({
    groupId: gid,
    eventId: eid,
    name: input.name,
    description: input.description,
    maxSize: input.maxSize,
    memberCount: 1,
    lookingForSkills: input.lookingForSkills,
    createdBy: uid,
  });

  try {
    await TeamMember.create({
      groupId: gid,
      teamId: team._id,
      eventId: eid,
      userId: uid,
    });
  } catch (err) {
    await Team.deleteOne({ _id: team._id });
    throw err;
  }

  emitToGroup(groupId, {
    type: 'team:created',
    groupId,
    entityId: team._id.toString(),
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'team:created',
    entityType: 'team',
    entityId: team._id.toString(),
    summary: `created team "${team.name}"`,
  });

  return { id: team._id.toString(), name: team.name };
}

export async function joinTeam(groupId: string, eventId: string, teamId: string, userId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const tid = toObjectId(teamId, 'teamId');
  const uid = toObjectId(userId, 'userId');

  const existing = await TeamMember.findOne({ eventId: eid, userId: uid }).lean();
  if (existing) {
    throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already in a team for this event');
  }

  // Atomic capacity check (D8)
  const claimed = await Team.findOneAndUpdate(
    scopedFilter(gid, {
      _id: tid,
      eventId: eid,
      $expr: { $lt: ['$memberCount', '$maxSize'] },
    }),
    { $inc: { memberCount: 1 } },
    { new: true },
  );

  if (!claimed) {
    const exists = await Team.exists(scopedFilter(gid, { _id: tid, eventId: eid }));
    if (!exists) throw new AppError(404, 'NOT_FOUND', 'Team not found');
    throw new AppError(409, 'TEAM_FULL', 'Team is already full');
  }

  try {
    await TeamMember.create({
      groupId: gid,
      teamId: tid,
      eventId: eid,
      userId: uid,
    });
  } catch (err: unknown) {
    await Team.updateOne({ _id: tid }, { $inc: { memberCount: -1 } });
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: number }).code === 11000
    ) {
      throw new AppError(409, 'ALREADY_IN_TEAM', 'You are already in a team for this event');
    }
    throw err;
  }

  emitToGroup(groupId, {
    type: 'team:updated',
    groupId,
    entityId: teamId,
    actorId: userId,
  });
}

export async function leaveTeam(
  groupId: string,
  eventId: string,
  teamId: string,
  userId: string,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const tid = toObjectId(teamId, 'teamId');
  const uid = toObjectId(userId, 'userId');

  const removed = await TeamMember.findOneAndDelete(
    scopedFilter(gid, { teamId: tid, eventId: eid, userId: uid }),
  );
  if (!removed) throw new AppError(404, 'NOT_FOUND', 'Not a member of this team');

  const updated = await Team.findOneAndUpdate(
    scopedFilter(gid, { _id: tid }),
    { $inc: { memberCount: -1 } },
    { new: true },
  );

  if (updated && updated.memberCount <= 0) {
    await Team.deleteOne({ _id: tid });
  }

  emitToGroup(groupId, {
    type: 'team:updated',
    groupId,
    entityId: teamId,
    actorId: userId,
  });
}

export async function deleteTeam(
  groupId: string,
  eventId: string,
  teamId: string,
  userId: string,
  role: GroupRole,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const tid = toObjectId(teamId, 'teamId');

  const team = await Team.findOne(scopedFilter(gid, { _id: tid, eventId: eid }));
  if (!team) throw new AppError(404, 'NOT_FOUND', 'Team not found');
  if (!canDeleteEntity(role, team.createdBy.toString(), userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the creator or an admin can delete this team');
  }

  await Promise.all([
    Team.deleteOne({ _id: tid }),
    TeamMember.deleteMany({ teamId: tid }),
  ]);

  emitToGroup(groupId, {
    type: 'team:deleted',
    groupId,
    entityId: teamId,
    actorId: userId,
  });
}
