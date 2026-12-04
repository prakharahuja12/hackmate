import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { GROUP_ROLES } from '@hackmate/shared';

const membershipSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: GROUP_ROLES, required: true, default: 'member' },
    joinedAt: { type: Date, default: () => new Date() },
    muted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

membershipSchema.index({ groupId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1 });

export type MembershipDoc = InferSchemaType<typeof membershipSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const Membership = mongoose.model('Membership', membershipSchema);
