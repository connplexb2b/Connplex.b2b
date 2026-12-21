import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEquipmentTelemetry extends Document {
  cinemaId: string;
  screenNumber: number;
  screenName: string;
  seatCapacity: number;
  projectorModel: string;
  audioSystem: string;
  status: 'Screening Live' | 'Idle' | 'Maintenance Required' | 'Offline';
  lampHours: number;
  lampTempC: number;
  hvacTempC: number;
  hvacSetpointC: number;
  upsLoadPercent: number;
  upsBatteryMinutes: number;
  firePanelStatus: 'Normal' | 'Alert' | 'Check Due';
  lastHeartbeatAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EquipmentTelemetrySchema = new Schema<IEquipmentTelemetry>(
  {
    cinemaId: { type: String, required: true, index: true },
    screenNumber: { type: Number, required: true },
    screenName: { type: String, required: true },
    seatCapacity: { type: Number, default: 40 },
    projectorModel: { type: String, default: 'Christie 4K Laser' },
    audioSystem: { type: String, default: 'Dolby Atmos' },
    status: {
      type: String,
      enum: ['Screening Live', 'Idle', 'Maintenance Required', 'Offline'],
      default: 'Idle',
      index: true,
    },
    lampHours: { type: Number, default: 0, min: 0 },
    lampTempC: { type: Number, default: 32 },
    hvacTempC: { type: Number, default: 22 },
    hvacSetpointC: { type: Number, default: 22 },
    upsLoadPercent: { type: Number, default: 45, min: 0, max: 100 },
    upsBatteryMinutes: { type: Number, default: 60, min: 0 },
    firePanelStatus: {
      type: String,
      enum: ['Normal', 'Alert', 'Check Due'],
      default: 'Normal',
    },
    lastHeartbeatAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

EquipmentTelemetrySchema.index({ cinemaId: 1, screenNumber: 1 }, { unique: true });

export const EquipmentTelemetry: Model<IEquipmentTelemetry> =
  mongoose.models.EquipmentTelemetry ||
  mongoose.model<IEquipmentTelemetry>(
    'EquipmentTelemetry',
    EquipmentTelemetrySchema,
    'equipment_telemetry'
  );

export default EquipmentTelemetry;
