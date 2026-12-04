import crypto from 'node:crypto';
import { Router } from 'express';
import { createEvents, type EventAttributes } from 'ics';
import mongoose from 'mongoose';
import { Event, Group, Membership } from '../../db/models/index.js';
import { authenticate } from '../../middleware/auth.js';
import { AppError } from '../../middleware/error.js';
import { requireGroupMember, requirePermission } from '../../middleware/groupAuth.js';

function hashIcsToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function toIcsDateArray(d: Date): [number, number, number, number, number] {
  return [
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
  ];
}

export const icsRouter: Router = Router({ mergeParams: true });

icsRouter.post(
  '/ics-token',
  authenticate,
  requireGroupMember,
  requirePermission('group:manage_settings'),
  async (req, res, next) => {
    try {
      const rawToken = crypto.randomBytes(24).toString('hex');
      await Group.updateOne(
        { _id: req.groupId },
        { $set: { icsTokenHash: hashIcsToken(rawToken) } },
      );
      res.json({ token: rawToken });
    } catch (err) {
      next(err);
    }
  },
);

icsRouter.get('/calendar.ics', async (req, res, next) => {
  try {
    const groupId = String((req.params as Record<string, string>).groupId);
    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      throw new AppError(404, 'NOT_FOUND', 'Group not found');
    }
    const group = await Group.findById(groupId).lean();
    if (!group) throw new AppError(404, 'NOT_FOUND', 'Group not found');

    const token = typeof req.query.token === 'string' ? req.query.token : null;
    let authorized = false;

    if (token && group.icsTokenHash && hashIcsToken(token) === group.icsTokenHash) {
      authorized = true;
    } else if (req.cookies?.hm_access) {
      // Fall back to cookie auth if member
      await new Promise<void>((resolve) => {
        authenticate(req, res, () => resolve());
      });
      if (req.userId) {
        const mem = await Membership.exists({ groupId: group._id, userId: req.userId });
        if (mem) authorized = true;
      }
    }

    if (!authorized) {
      throw new AppError(404, 'NOT_FOUND', 'Calendar feed not found');
    }

    const events = await Event.find({ groupId: group._id, deletedAt: null }).lean();
    const icsEvents: EventAttributes[] = [];

    for (const ev of events) {
      icsEvents.push({
        uid: `${ev._id.toString()}@hackmate`,
        title: ev.title,
        description: ev.description || undefined,
        location: ev.location?.text || undefined,
        start: toIcsDateArray(ev.startAt),
        startInputType: 'utc',
        end: toIcsDateArray(ev.endAt),
        endInputType: 'utc',
      });

      for (const dl of ev.deadlines) {
        icsEvents.push({
          uid: `${ev._id.toString()}-${dl.id}@hackmate`,
          title: `[Deadline] ${ev.title}: ${dl.label}`,
          start: toIcsDateArray(dl.at),
          startInputType: 'utc',
          duration: { minutes: 30 },
        });
      }
    }

    const { error, value } = createEvents(icsEvents, { calName: `HackMate - ${group.name}` });
    if (error) {
      throw new AppError(500, 'ICS_ERROR', 'Failed to generate ICS calendar');
    }

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${group.name.replace(/[^a-z0-9]/gi, '_')}.ics"`);
    res.send(value ?? '');
  } catch (err) {
    next(err);
  }
});
