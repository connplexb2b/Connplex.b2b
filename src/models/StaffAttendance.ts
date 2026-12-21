import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStaffAttendance extends Document {
  cinemaId: string;
  employeeId: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  inTime?: string;
  outTime?: string;
  overtimeHours: number;
  status: 'Present' | 'Late' | 'Half Day' | 'Absent' | 'On Leave';
  source: 'Manual' | 'Vista POS' | 'Biometric';
  createdAt: Date;
  updatedAt: Date;
}

const StaffAttendanceSchema = new Schema<IStaffAttendance>(
  {
    cinemaId: { type: String, required: true, index: true },
    employeeId: { type: String, required: true, index: true },
    employeeName: { type: String, required: true },
    date: { type: String, required: true, index: true },
    inTime: { type: String, default: '' },
    outTime: { type: String, default: '' },
    overtimeHours: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['Present', 'Late', 'Half Day', 'Absent', 'On Leave'],
      default: 'Present',
    },
    source: {
      type: String,
      enum: ['Manual', 'Vista POS', 'Biometric'],
      default: 'Manual',
    },
  },
  { timestamps: true }
);

StaffAttendanceSchema.index({ cinemaId: 1, employeeId: 1, date: 1 }, { unique: true });

export const StaffAttendance: Model<IStaffAttendance> =
  mongoose.models.StaffAttendance ||
  mongoose.model<IStaffAttendance>('StaffAttendance', StaffAttendanceSchema, 'staff_attendance');

export default StaffAttendance;
