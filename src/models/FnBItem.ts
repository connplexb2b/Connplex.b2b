import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFnBItem extends Document {
  cinemaId: string;
  itemCode: string;
  name: string;
  category: 'Popcorn' | 'Beverages' | 'Hot Food' | 'Combos' | 'Packaged Snacks' | '3D Glasses';
  retailPrice: number;
  costPrice: number;
  taxRate: number;
  stockQty: number;
  reorderLevel: number;
  unit: string;
  unitsSold: number;
  supplier?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FnBItemSchema = new Schema<IFnBItem>(
  {
    cinemaId: { type: String, required: true, index: true },
    itemCode: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Popcorn', 'Beverages', 'Hot Food', 'Combos', 'Packaged Snacks', '3D Glasses'],
      default: 'Popcorn',
      index: true,
    },
    retailPrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 5, min: 0 },
    stockQty: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 25, min: 0 },
    unit: { type: String, default: 'units' },
    unitsSold: { type: Number, default: 0, min: 0 },
    supplier: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

FnBItemSchema.index({ cinemaId: 1, itemCode: 1 }, { unique: true });

export const FnBItem: Model<IFnBItem> =
  mongoose.models.FnBItem ||
  mongoose.model<IFnBItem>('FnBItem', FnBItemSchema, 'fnb_items');

export default FnBItem;
