import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMaintenanceTicket extends Document {
  cinemaId: string;
  ticketId: string;
  equipmentId: string;
  equipmentType: 'Projector' | 'Audio' | 'HVAC' | 'UPS / Power' | 'Seating' | 'Fire Safety' | 'Other';
  title: string;
  description?: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  vendorAssigned?: string;
  slaDueDate?: string;
  status: 'Open' | 'Vendor Dispatched' | 'In Progress' | 'Repaired' | 'Closed';
  reportedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const MaintenanceTicketSchema = new Schema<IMaintenanceTicket>(
  {
    cinemaId: { type: String, required: true, index: true },
    ticketId: { type: String, required: true, unique: true, index: true },
    equipmentId: { type: String, default: 'GEN-01' },
    equipmentType: {
      type: String,
      enum: ['Projector', 'Audio', 'HVAC', 'UPS / Power', 'Seating', 'Fire Safety', 'Other'],
      default: 'Other',
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
      index: true,
    },
    vendorAssigned: { type: String, default: '' },
    slaDueDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Open', 'Vendor Dispatched', 'In Progress', 'Repaired', 'Closed'],
      default: 'Open',
      index: true,
    },
    reportedBy: { type: String, default: 'Operations Lead' },
  },
  { timestamps: true }
);

MaintenanceTicketSchema.index({ cinemaId: 1, status: 1, createdAt: -1 });

export const MaintenanceTicket: Model<IMaintenanceTicket> =
  mongoose.models.MaintenanceTicket ||
  mongoose.model<IMaintenanceTicket>(
    'MaintenanceTicket',
    MaintenanceTicketSchema,
    'maintenance_tickets'
  );

export default MaintenanceTicket;
