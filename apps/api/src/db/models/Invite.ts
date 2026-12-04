import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const inviteSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    code: { type: String, required: true },
    expiresAt: { type: Date, default: null },
    maxUses: { type: Number, default: null },
    useCount: { type: Number, default: 0 },
    revokedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

inviteSchema.index({ code: 1 }, { unique: true });
inviteSchema.index({ groupId: 1 });

export type InviteDoc = InferSchemaType<typeof inviteSchema> & { _id: mongoose.Types.ObjectId };
export const Invite = mongoose.model('Invite', inviteSchema);
