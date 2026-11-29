import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFranchiseUser extends Document {
  userId: string;
  username: string; // e.g. 'prahladnagar' or email
  email: string;
  name: string;
  role: 'CORPORATE_ADMIN' | 'FRANCHISE_OWNER' | 'MANAGER';
  franchiseCode: string; // e.g. 'FR-CL16' or 'ALL'
  cinemaId: string; // e.g. 'FR-CL16' or 'c5'
  passwordHash: string; // scrypt salt:hash
  permissions: string[]; // ['overview', 'movies', 'finance', 'offers']
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FranchiseUserSchema = new Schema<IFranchiseUser>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['CORPORATE_ADMIN', 'FRANCHISE_OWNER', 'MANAGER'],
      default: 'FRANCHISE_OWNER',
      index: true,
    },
    franchiseCode: { type: String, required: true, trim: true, index: true },
    cinemaId: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    permissions: {
      type: [String],
      default: ['overview', 'movies', 'finance', 'offers'],
    },
    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const FranchiseUser: Model<IFranchiseUser> =
  mongoose.models.FranchiseUser ||
  mongoose.model<IFranchiseUser>('FranchiseUser', FranchiseUserSchema, 'franchise_users');

export default FranchiseUser;
