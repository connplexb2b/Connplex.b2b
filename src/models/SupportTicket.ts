import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISupportComment {
  author: string;
  role?: string;
  time: string;
  text: string;
}

export interface ISupportTicket extends Document {
  cinemaId: string;
  ticketId: string;
  subject: string;
  category: 'Technical' | 'POS / Billing' | 'Concessions' | 'Facility / Maintenance' | 'Dispute' | 'General';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'New' | 'Assigned' | 'In Progress' | 'Waiting' | 'Resolved' | 'Closed';
  assignee: string;
  slaHours: number;
  description: string;
  createdBy: string;
  comments: ISupportComment[];
  createdAt: Date;
  updatedAt: Date;
}

const SupportCommentSchema = new Schema<ISupportComment>(
  {
    author: { type: String, required: true },
    role: { type: String, default: '' },
    time: { type: String, required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    cinemaId: { type: String, required: true, index: true },
    ticketId: { type: String, required: true, unique: true, index: true },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Technical', 'POS / Billing', 'Concessions', 'Facility / Maintenance', 'Dispute', 'General'],
      default: 'General',
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['New', 'Assigned', 'In Progress', 'Waiting', 'Resolved', 'Closed'],
      default: 'New',
      index: true,
    },
    assignee: { type: String, default: 'Connplex Support Desk' },
    slaHours: { type: Number, default: 24 },
    description: { type: String, default: '' },
    createdBy: { type: String, default: 'Franchise Partner' },
    comments: { type: [SupportCommentSchema], default: [] },
  },
  { timestamps: true }
);

SupportTicketSchema.index({ cinemaId: 1, createdAt: -1 });

export const SupportTicket: Model<ISupportTicket> =
  mongoose.models.SupportTicket ||
  mongoose.model<ISupportTicket>('SupportTicket', SupportTicketSchema, 'support_tickets');

export default SupportTicket;
