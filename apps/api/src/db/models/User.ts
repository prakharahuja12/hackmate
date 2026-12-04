import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { AVATAR_COLORS, DEFAULT_REMINDER_OFFSETS } from '@hackmate/shared';

const notificationPrefsSchema = new Schema(
  {
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    push: { type: Boolean, default: false },
    offsets: { type: [Number], default: () => [...DEFAULT_REMINDER_OFFSETS] },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true, trim: true },
    avatarColor: { type: String, default: () => AVATAR_COLORS[0] },
    bio: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
    skills: { type: [String], default: [] },
    themePref: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    notificationPrefs: { type: notificationPrefsSchema, default: () => ({}) },
    lastActiveGroupId: { type: Schema.Types.ObjectId, ref: 'Group', default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId };
export const User = mongoose.model('User', userSchema);
