import mongoose, { Schema } from 'mongoose';

const InvestorUploadChunkSchema = new Schema(
  {
    uploadId: { type: String, required: true, index: true },
    chunkIndex: { type: Number, required: true },
    totalChunks: { type: Number, required: true },
    data: { type: Buffer, required: true },
    createdAt: { type: Date, default: Date.now, expires: 3600 },
  },
  { collection: 'investoruploadchunks' }
);

InvestorUploadChunkSchema.index({ uploadId: 1, chunkIndex: 1 }, { unique: true });

export const InvestorUploadChunk =
  mongoose.models.InvestorUploadChunk ||
  mongoose.model('InvestorUploadChunk', InvestorUploadChunkSchema);
export default InvestorUploadChunk;
