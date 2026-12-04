import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_REMINDER_OFFSETS,
  DEFAULT_STATUSES,
} from '@hackmate/shared';

const groupStatusSubSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    color: { type: String, required: true },
    order: { type: Number, required: true },
  },
  { _id: false },
);

const groupCategorySubSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    color: { type: String, required: true },
  },
  { _id: false },
);

const groupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    emoji: { type: String, default: '🚀' },
    color: { type: String, default: '#6366f1' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    statuses: {
      type: [groupStatusSubSchema],
      default: () => DEFAULT_STATUSES.map((s) => ({ ...s })),
    },
    categories: {
      type: [groupCategorySubSchema],
      default: () => DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    },
    reminderOffsets: {
      type: [Number],
      default: () => [...DEFAULT_REMINDER_OFFSETS],
    },
    icsTokenHash: { type: String, default: null },
    memberCount: { type: Number, default: 1 },
  },
  { timestamps: true },
);

export type GroupDoc = InferSchemaType<typeof groupSchema> & { _id: mongoose.Types.ObjectId };
export const Group = mongoose.model('Group', groupSchema);
