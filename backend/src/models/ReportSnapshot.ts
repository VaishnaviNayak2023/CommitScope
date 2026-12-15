import { Schema, model, type Document, type Types } from 'mongoose';

export interface IReportSnapshot extends Document<Types.ObjectId> {
  snapshotId: string;
  username: string;
  generatedAt: Date;
  payload: Record<string, unknown>;
  userId?: Types.ObjectId;
  createdAt: Date;
}

const reportSnapshotSchema = new Schema<IReportSnapshot>(
  {
    snapshotId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      maxlength: 64,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 39,
    },
    generatedAt: {
      type: Date,
      required: true,
    },
    payload: {
      type: Schema.Types.Mixed,
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
  },
  { timestamps: true, versionKey: false },
);

export const ReportSnapshot = model<IReportSnapshot>('ReportSnapshot', reportSnapshotSchema);
