import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const eventUserStateSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    bookmarked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

eventUserStateSchema.index({ userId: 1, eventId: 1 }, { unique: true });

export type EventUserStateDoc = InferSchemaType<typeof eventUserStateSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const EventUserState = mongoose.model('EventUserState', eventUserStateSchema);
