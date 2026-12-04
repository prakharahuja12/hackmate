import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const noteSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', default: null },
    title: { type: String, required: true, trim: true },
    content: { type: Schema.Types.Mixed, default: () => ({ type: 'doc', content: [] }) },
    plainText: { type: String, default: '' },
    pinned: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, required: true, default: 1 },
  },
  { timestamps: true },
);

noteSchema.index({ groupId: 1, pinned: 1, updatedAt: -1 });
noteSchema.index({ title: 'text', plainText: 'text' });

export type NoteDoc = InferSchemaType<typeof noteSchema> & { _id: mongoose.Types.ObjectId };
export const Note = mongoose.model('Note', noteSchema);
