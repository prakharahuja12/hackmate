import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const reminderJobSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    deadlineId: { type: String, default: null },
    kind: { type: String, required: true }, // 'event_start' | 'registration' | 'submission' | 'results' | 'custom'
    offsetMinutes: { type: Number, required: true },
    fireAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending', 'claimed', 'sent', 'cancelled'],
      default: 'pending',
    },
    claimedAt: { type: Date, default: null },
    claimedBy: { type: String, default: null },
    dedupeKey: { type: String, required: true },
  },
  { timestamps: true },
);

reminderJobSchema.index({ dedupeKey: 1 }, { unique: true });
reminderJobSchema.index({ status: 1, fireAt: 1 });
reminderJobSchema.index({ eventId: 1 });

export type ReminderJobDoc = InferSchemaType<typeof reminderJobSchema> & {
  _id: mongoose.Types.ObjectId;
};
export const ReminderJob = mongoose.model('ReminderJob', reminderJobSchema);
