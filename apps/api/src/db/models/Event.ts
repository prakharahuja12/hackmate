import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import {
  DEADLINE_KINDS,
  DEFAULT_SUBMISSION_CHECKLIST,
  LOCATION_MODES,
  SUBMISSION_LINK_KINDS,
} from '@hackmate/shared';

const deadlineSubSchema = new Schema(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: DEADLINE_KINDS, required: true },
    at: { type: Date, required: true },
    label: { type: String, required: true },
  },
  { _id: false },
);

const locationSubSchema = new Schema(
  {
    mode: { type: String, enum: LOCATION_MODES, default: 'online' },
    text: { type: String, default: '' },
    url: { type: String, default: '' },
  },
  { _id: false },
);

const submissionLinkSubSchema = new Schema(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: SUBMISSION_LINK_KINDS, required: true },
    label: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false },
);

const submissionChecklistSubSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    done: { type: Boolean, default: false },
    doneBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    doneAt: { type: Date, default: null },
  },
  { _id: false },
);

const submissionSubSchema = new Schema(
  {
    links: { type: [submissionLinkSubSchema], default: [] },
    checklist: {
      type: [submissionChecklistSubSchema],
      default: () =>
        DEFAULT_SUBMISSION_CHECKLIST.map((text, idx) => ({
          id: `chk_${idx + 1}`,
          text,
          done: false,
          doneBy: null,
          doneAt: null,
        })),
    },
    submittedAt: { type: Date, default: null },
  },
  { _id: false },
);

const eventSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    categoryKey: { type: String, required: true, default: 'hackathon' },
    statusKey: { type: String, required: true, default: 'to_register' },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    allDay: { type: Boolean, default: false },
    timezone: { type: String, required: true, default: 'UTC' },
    location: { type: locationSubSchema, default: () => ({ mode: 'online', text: '' }) },
    registrationUrl: { type: String, default: '' },
    deadlines: { type: [deadlineSubSchema], default: [] },
    prize: { type: String, default: '' },
    teamSizeMin: { type: Number, default: null },
    teamSizeMax: { type: Number, default: null },
    tags: { type: [String], default: [] },
    pinned: { type: Boolean, default: false },
    submission: { type: submissionSubSchema, default: () => ({}) },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, required: true, default: 1 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

eventSchema.index({ groupId: 1, deletedAt: 1, startAt: 1 });
eventSchema.index({ groupId: 1, pinned: 1 });
eventSchema.index({ groupId: 1, 'deadlines.at': 1 });

export type EventDoc = InferSchemaType<typeof eventSchema> & { _id: mongoose.Types.ObjectId };
export const Event = mongoose.model('Event', eventSchema);
