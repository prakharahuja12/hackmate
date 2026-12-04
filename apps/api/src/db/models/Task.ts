import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { TASK_STATUSES } from '@hackmate/shared';

const taskChecklistSubSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    done: { type: Boolean, default: false },
  },
  { _id: false },
);

const taskSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', default: null },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    assigneeIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    dueAt: { type: Date, default: null },
    status: { type: String, enum: TASK_STATUSES, required: true, default: 'todo' },
    checklist: { type: [taskChecklistSubSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, required: true, default: 1 },
  },
  { timestamps: true },
);

taskSchema.index({ groupId: 1, status: 1, dueAt: 1 });
taskSchema.index({ assigneeIds: 1, dueAt: 1 });

export type TaskDoc = InferSchemaType<typeof taskSchema> & { _id: mongoose.Types.ObjectId };
export const Task = mongoose.model('Task', taskSchema);
