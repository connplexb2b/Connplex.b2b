import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFranchiseOffer extends Document {
  offerId: string;
  cinemaId: string; // FranchiseCode (e.g. 'FR-CL16') or 'c5' or 'all'
  code: string;
  title: string;
  description: string;
  discountType: 'Percentage' | 'Flat' | 'BOGO' | 'F&B Combo';
  discountValue: number;
  minTicketsRequired: number;
  maxDiscountAmount?: number;
  applicableDays: 'All Days' | 'Weekdays Only' | 'Weekends Only';
  validFrom: string;
  validUntil: string;
  usageLimit: number;
  timesRedeemed: number;
  totalSavingsGranted: number;
  status: 'Active' | 'Paused' | 'Expired';
  createdAt: Date;
  updatedAt: Date;
}

const FranchiseOfferSchema = new Schema<IFranchiseOffer>(
  {
    offerId: { type: String, required: true, unique: true, index: true },
    cinemaId: { type: String, required: true, index: true },
    code: { type: String, required: true, uppercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: 'Special cinema promotion.' },
    discountType: {
      type: String,
      enum: ['Percentage', 'Flat', 'BOGO', 'F&B Combo'],
      default: 'Percentage',
    },
    discountValue: { type: Number, required: true, min: 0 },
    minTicketsRequired: { type: Number, default: 1, min: 1 },
    maxDiscountAmount: { type: Number, default: 0 },
    applicableDays: {
      type: String,
      enum: ['All Days', 'Weekdays Only', 'Weekends Only'],
      default: 'All Days',
    },
    validFrom: { type: String, default: '' },
    validUntil: { type: String, default: '' },
    usageLimit: { type: Number, default: 1000 },
    timesRedeemed: { type: Number, default: 0 },
    totalSavingsGranted: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Active', 'Paused', 'Expired'],
      default: 'Active',
      index: true,
    },
  },
  { timestamps: true }
);

FranchiseOfferSchema.index({ cinemaId: 1, status: 1 });

export const FranchiseOffer: Model<IFranchiseOffer> =
  mongoose.models.FranchiseOffer ||
  mongoose.model<IFranchiseOffer>('FranchiseOffer', FranchiseOfferSchema, 'franchise_offers');

export default FranchiseOffer;
