import mongoose, { Schema } from 'mongoose';

const CareerCvFileSchema = new Schema(
  {
    fileId: { type: String, required: true, unique: true, index: true },
    applicationId: { type: String, index: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, collection: 'careercvfiles' }
);

export const CareerCvFile =
  mongoose.models.CareerCvFile || mongoose.model('CareerCvFile', CareerCvFileSchema);
export default CareerCvFile;
