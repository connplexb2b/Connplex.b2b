import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStaffMember extends Document {
  cinemaId: string;
  employeeId: string;
  name: string;
  designation:
    | 'Cinema Manager'
    | 'Projectionist'
    | 'Box Office Cashier'
    | 'F&B Attendant'
    | 'Usher / Housekeeping'
    | 'Security'
    | 'Technician'
    | 'Other';
  phone?: string;
  email?: string;
  shiftTiming: string; // e.g. '09:00 - 18:00'
  status: 'Active' | 'On Leave' | 'Inactive';
  joinedDate?: string;
  certifications: string[];
  createdAt: Date;
  updatedAt: Date;
}

const StaffMemberSchema = new Schema<IStaffMember>(
  {
    cinemaId: { type: String, required: true, index: true },
    employeeId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    designation: {
      type: String,
      enum: [
        'Cinema Manager',
        'Projectionist',
        'Box Office Cashier',
        'F&B Attendant',
        'Usher / Housekeeping',
        'Security',
        'Technician',
        'Other',
      ],
      default: 'Other',
    },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    shiftTiming: { type: String, default: '09:00 - 18:00' },
    status: {
      type: String,
      enum: ['Active', 'On Leave', 'Inactive'],
      default: 'Active',
      index: true,
    },
    joinedDate: { type: String, default: '' },
    certifications: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const StaffMember: Model<IStaffMember> =
  mongoose.models.StaffMember ||
  mongoose.model<IStaffMember>('StaffMember', StaffMemberSchema, 'cinema_staff');

export default StaffMember;
