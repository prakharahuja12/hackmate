import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const teamMemberSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

teamMemberSchema.index({ eventId: 1, userId: 1 }, { unique: true });
teamMemberSchema.index({ teamId: 1 });

export type TeamMemberDoc = InferSchemaType<typeof teamMemberSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const TeamMember = mongoose.model('TeamMember', teamMemberSchema);
