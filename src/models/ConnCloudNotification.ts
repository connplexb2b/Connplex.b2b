import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IConnCloudNotification extends Document {
  cinemaId: string;
  notificationId: string;
  type: 'Critical' | 'Warning' | 'Info' | 'Success';
  category: string;
  message: string;
  severity: number; // 1 = Critical, 2 = Warning, 3 = Info, 4 = Success
  actionRoute?: string;
  read: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ConnCloudNotificationSchema = new Schema<IConnCloudNotification>(
  {
    cinemaId: { type: String, required: true, index: true },
    notificationId: { type: String, required: true, unique: true, index: true },
    type: {
      type: String,
      enum: ['Critical', 'Warning', 'Info', 'Success'],
      default: 'Info',
      index: true,
    },
    category: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    severity: { type: Number, default: 3, min: 1, max: 4 },
    actionRoute: { type: String, default: '/conncloud/dashboard' },
    read: { type: Boolean, default: false, index: true },
    acknowledgedBy: { type: String, default: null },
    acknowledgedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ConnCloudNotificationSchema.index({ cinemaId: 1, read: 1, createdAt: -1 });

export const ConnCloudNotification: Model<IConnCloudNotification> =
  mongoose.models.ConnCloudNotification ||
  mongoose.model<IConnCloudNotification>(
    'ConnCloudNotification',
    ConnCloudNotificationSchema,
    'conncloud_notifications'
  );

export default ConnCloudNotification;
