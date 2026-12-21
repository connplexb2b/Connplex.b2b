import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITicketTransaction extends Document {
  cinemaId: string;
  bookingRef: string;
  businessDate: string; // YYYY-MM-DD
  showTime: string;
  movieTitle: string;
  screenName: string;
  seats: string[];
  seatCount: number;
  channel: 'Online Web' | 'BookMyShow' | 'Paytm' | 'Counter / POS' | 'Kiosk';
  paymentMethod: 'UPI' | 'Credit Card' | 'Debit Card' | 'Cash' | 'Wallet';
  amount: number;
  discount: number;
  status: 'Confirmed' | 'Cancelled' | 'Refunded' | 'Complimentary';
  issuedBy?: string;
  customerMaskedName?: string;
  customerMaskedPhone?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TicketTransactionSchema = new Schema<ITicketTransaction>(
  {
    cinemaId: { type: String, required: true, index: true },
    bookingRef: { type: String, required: true, unique: true, index: true },
    businessDate: { type: String, required: true, index: true },
    showTime: { type: String, required: true },
    movieTitle: { type: String, required: true, trim: true },
    screenName: { type: String, required: true, default: 'Screen 1' },
    seats: { type: [String], default: [] },
    seatCount: { type: Number, required: true, min: 1, default: 1 },
    channel: {
      type: String,
      enum: ['Online Web', 'BookMyShow', 'Paytm', 'Counter / POS', 'Kiosk'],
      default: 'Counter / POS',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Credit Card', 'Debit Card', 'Cash', 'Wallet'],
      default: 'UPI',
    },
    amount: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['Confirmed', 'Cancelled', 'Refunded', 'Complimentary'],
      default: 'Confirmed',
      index: true,
    },
    issuedBy: { type: String, default: '' },
    customerMaskedName: { type: String, default: '' },
    customerMaskedPhone: { type: String, default: '' },
  },
  { timestamps: true }
);

TicketTransactionSchema.index({ cinemaId: 1, businessDate: -1 });

export const TicketTransaction: Model<ITicketTransaction> =
  mongoose.models.TicketTransaction ||
  mongoose.model<ITicketTransaction>('TicketTransaction', TicketTransactionSchema, 'ticket_transactions');

export default TicketTransaction;
