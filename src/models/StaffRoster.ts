import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStaffRoster extends Document {
  cinemaId: string;
  rosterId: string;
  employeeId: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  shiftLabel: 'Morning' | 'Afternoon' | 'Evening' | 'Night' | 'Off';
  shiftStart: string;
  shiftEnd: string;
  station: string; // e.g. 'Screen 1', 'Box Office', 'Concessions'
  createdAt: Date;
  updatedAt: Date;
}

const StaffRosterSchema = new Schema<IStaffRoster>(
  {
    cinemaId: { type: String, required: true, index: true },
    rosterId: { type: String, required: true, unique: true, index: true },
    employeeId: { type: String, required: true, index: true },
    employeeName: { type: String, required: true },
    date: { type: String, required: true, index: true },
    shiftLabel: {
      type: String,
      enum: ['Morning', 'Afternoon', 'Evening', 'Night', 'Off'],
      default: 'Morning',
    },
    shiftStart: { type: String, default: '09:00' },
    shiftEnd: { type: String, default: '18:00' },
    station: { type: String, default: 'Box Office' },
  },
  { timestamps: true }
);

StaffRosterSchema.index({ cinemaId: 1, date: 1 });

export const StaffRoster: Model<IStaffRoster> =
  mongoose.models.StaffRoster ||
  mongoose.model<IStaffRoster>('StaffRoster', StaffRosterSchema, 'staff_rosters');

export default StaffRoster;
