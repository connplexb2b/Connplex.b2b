import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFnBWastage extends Document {
  cinemaId: string;
  wastageId: string;
  itemCode: string;
  itemName: string;
  quantity: number;
  unit: string;
  costImpact: number;
  reason: 'Expired' | 'Spilled' | 'Machine Failure' | 'Damaged' | 'Sampling' | 'Other';
  date: string; // YYYY-MM-DD
  reportedBy: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const FnBWastageSchema = new Schema<IFnBWastage>(
  {
    cinemaId: { type: String, required: true, index: true },
    wastageId: { type: String, required: true, unique: true, index: true },
    itemCode: { type: String, required: true },
    itemName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'units' },
    costImpact: { type: Number, default: 0, min: 0 },
    reason: {
      type: String,
      enum: ['Expired', 'Spilled', 'Machine Failure', 'Damaged', 'Sampling', 'Other'],
      default: 'Other',
    },
    date: { type: String, required: true, index: true },
    reportedBy: { type: String, default: 'Concessions Lead' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

FnBWastageSchema.index({ cinemaId: 1, date: -1 });

export const FnBWastage: Model<IFnBWastage> =
  mongoose.models.FnBWastage ||
  mongoose.model<IFnBWastage>('FnBWastage', FnBWastageSchema, 'fnb_wastage');

export default FnBWastage;
