import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import mongoose from 'mongoose';
import type { Investor, InvestorFileType, InvestorFile } from '@/lib/media-utils';
import { connectToDatabase } from '@/lib/db';
import { Investor as InvestorModel } from '@/models/Investor';
import { InvestorFileContent as InvestorFileContentModel } from '@/models/InvestorFileContent';
import { ALL_PREDEFINED_SECTIONS, doSectionTitlesMatch } from '@/lib/investor-sections';

const BSON_SAFE_FILE_LIMIT = 14 * 1024 * 1024; // 14MB (below MongoDB 16MB BSON doc limit)
const INVESTOR_GRIDFS_BUCKET = 'investorfiles';

export type { Investor, InvestorFileType, InvestorFile };
export { formatDate, formatFileSize, getAcceptForType } from '@/lib/media-utils';
export { INVESTOR_SECTION_GROUPS, ALL_PREDEFINED_SECTIONS, doSectionTitlesMatch } from '@/lib/investor-sections';

const DATA_PATH = path.join(process.cwd(), 'data', 'admin-investors.json');
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'investors');

const PDF_MIME = new Set(['application/pdf']);
const AUDIO_MIME = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/webm',
  'audio/aac',
]);

export function isAllowedMime(type: string, mime: string): boolean {
  if (type === 'pdf' || type === 'Files' || !type) {
    return PDF_MIME.has(mime) || mime === 'application/octet-stream' || mime === 'application/x-pdf';
  }
  if (type === 'audio') {
    return AUDIO_MIME.has(mime) || mime.startsWith('audio/');
  }
  return PDF_MIME.has(mime) || AUDIO_MIME.has(mime) || mime.startsWith('audio/') || mime === 'application/octet-stream';
}

export async function ensureUploadDir(investorId: string): Promise<string> {
  const dir = path.join(UPLOAD_DIR, investorId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function readInvestors(): Promise<Investor[]> {
  try {
    await connectToDatabase();
    
    // Find all investors in DB
    const docs = await InvestorModel.find({}).sort({ updatedAt: -1 }).lean();
    
    if (docs.length === 0) {
      // Seed fallback from local JSON
      try {
        const raw = await fs.readFile(DATA_PATH, 'utf-8');
        const list = JSON.parse(raw) as Investor[];
        if (list.length > 0) {
          await InvestorModel.insertMany(
            list.map(item => ({
              id: item.id,
              title: item.title,
              type: item.type,
              parent: item.parent || '',
              files: item.files.map(f => ({
                id: f.id,
                originalName: f.originalName,
                storedName: f.storedName,
                url: f.url,
                mimeType: f.mimeType,
                size: f.size,
                title: f.title
              }))
            }))
          );
          return list;
        }
      } catch (seedErr) {
        console.error('Failed to seed investors from local JSON file:', seedErr);
      }
    }
    
    return docs.map((doc: any) => ({
      id: doc.id,
      title: doc.title,
      type: doc.type,
      parent: doc.parent || '',
      files: doc.files.map((f: any) => ({
        id: f.id,
        originalName: f.originalName,
        storedName: f.storedName,
        url: f.url,
        mimeType: f.mimeType,
        size: f.size,
        title: f.title
      })),
      updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
    })) as Investor[];
  } catch (error) {
    console.error('Error reading investors from MongoDB:', error);
    try {
      const raw = await fs.readFile(DATA_PATH, 'utf-8');
      return JSON.parse(raw) as Investor[];
    } catch {
      return [];
    }
  }
}

export async function writeInvestors(investors: Investor[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  try {
    await fs.chmod(DATA_PATH, 0o666);
  } catch (e) {}
  try {
    await fs.writeFile(DATA_PATH, JSON.stringify(investors, null, 2), 'utf-8');
  } catch (e: any) {
    console.warn('Silent warning: Failed to write database backup to local filesystem:', e?.message);
  }
}

export async function getInvestor(id: string): Promise<Investor | null> {
  await connectToDatabase();
  const doc: any = await InvestorModel.findOne({ id }).lean();
  if (!doc) return null;
  return {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent || '',
    files: doc.files.map((f: any) => ({
      id: f.id,
      originalName: f.originalName,
      storedName: f.storedName,
      url: f.url,
      mimeType: f.mimeType,
      size: f.size,
      title: f.title
    })),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
  };
}

export async function createInvestor(data: {
  title: string;
  type: InvestorFileType;
  parent?: string;
}): Promise<Investor> {
  await connectToDatabase();
  const id = randomUUID();
  const investorData = {
    id,
    title: data.title.trim(),
    type: data.type,
    parent: data.parent?.trim() || '',
    files: [],
  };
  const doc = await InvestorModel.create(investorData);
  
  // Try to write to local JSON for fallback asynchronously
  readInvestors().then(writeInvestors).catch(() => {});

  return {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent,
    files: [],
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
  };
}

export async function updateInvestor(
  id: string,
  data: { title?: string; type?: InvestorFileType; parent?: string }
): Promise<Investor | null> {
  await connectToDatabase();
  const updateData: any = {};
  if (data.title !== undefined) updateData.title = data.title.trim();
  if (data.type !== undefined) updateData.type = data.type;
  if (data.parent !== undefined) updateData.parent = data.parent.trim();

  const doc: any = await InvestorModel.findOneAndUpdate({ id }, { $set: updateData }, { new: true }).lean();
  if (!doc) return null;

  // Try to write to local JSON for fallback asynchronously
  readInvestors().then(writeInvestors).catch(() => {});

  return {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent || '',
    files: doc.files.map((f: any) => ({
      id: f.id,
      originalName: f.originalName,
      storedName: f.storedName,
      url: f.url,
      mimeType: f.mimeType,
      size: f.size,
      title: f.title
    })),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
  };
}

export async function deleteInvestor(id: string): Promise<boolean> {
  await connectToDatabase();
  const doc = await InvestorModel.findOne({ id });
  if (!doc) return false;

  // Delete all file contents associated with this investor from InvestorFileContent & GridFS
  try {
    const fileNames = doc.files.map((f: any) => f.storedName);
    if (fileNames.length > 0) {
      await InvestorFileContentModel.deleteMany({ filename: { $in: fileNames } });
      await deleteFromInvestorGridFS(fileNames);
    }
  } catch (err) {
    console.error('Failed to delete file contents from MongoDB:', err);
  }

  // Delete physical files if writable (will fail silently on Vercel)
  const dir = path.join(UPLOAD_DIR, id);
  try {
    await fs.rm(dir, { recursive: true, force: true });
  } catch {}

  await InvestorModel.deleteOne({ id });

  // Try to write to local JSON for fallback asynchronously
  readInvestors().then(writeInvestors).catch(() => {});

  return true;
}

export function validateInvestorFileMeta(
  fileName: string,
  mimeType: string,
  size: number
): { isPdf: boolean; isAudio: boolean; fileExt: string; mime: string } | { error: string } {
  const maxSize = 50 * 1024 * 1024;
  if (size > maxSize) return { error: 'File exceeds 50MB limit' };

  const ext = path.extname(fileName || '').toLowerCase();
  const mimeLower = (mimeType || '').toLowerCase();
  const isPdf =
    ext === '.pdf' ||
    mimeLower === 'application/pdf' ||
    mimeLower === 'application/octet-stream' ||
    mimeLower === 'application/x-pdf';
  const isAudio =
    ['.mp3', '.wav', '.m4a', '.ogg', '.webm', '.aac'].includes(ext) ||
    mimeLower.startsWith('audio/');

  if (!isPdf && !isAudio) {
    return {
      error: 'Only PDF or Audio files (.mp3, .wav, .m4a) are allowed.',
    };
  }

  const fileExt = ext || (isPdf ? '.pdf' : '.mp3');
  const mime = mimeType || (isPdf ? 'application/pdf' : 'audio/mpeg');
  return { isPdf, isAudio, fileExt, mime };
}

async function saveToInvestorGridFS(filename: string, buffer: Buffer, mimeType: string): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database not connected');
  const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: INVESTOR_GRIDFS_BUCKET });

  // Remove any existing GridFS entries with the same filename before uploading
  const existing = await bucket.find({ filename }).toArray();
  for (const item of existing) {
    await bucket.delete(item._id);
  }

  await new Promise<void>((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: { mimeType },
    });
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve());
    uploadStream.end(buffer);
  });
}

async function deleteFromInvestorGridFS(filenames: string[]): Promise<void> {
  const db = mongoose.connection.db;
  if (!db || filenames.length === 0) return;
  const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: INVESTOR_GRIDFS_BUCKET });
  const existing = await bucket.find({ filename: { $in: filenames } }).toArray();
  for (const item of existing) {
    await bucket.delete(item._id);
  }
}

export async function readInvestorFileFromGridFS(
  filenames: string[]
): Promise<{ data: Buffer; mimeType?: string } | null> {
  try {
    await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db || filenames.length === 0) return null;
    const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: INVESTOR_GRIDFS_BUCKET });
    const fileDoc: any = await bucket.find({ filename: { $in: filenames } }).limit(1).next();
    if (!fileDoc) return null;

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const downloadStream = bucket.openDownloadStream(fileDoc._id);
      downloadStream.on('data', (chunk: Buffer) => chunks.push(chunk));
      downloadStream.on('error', reject);
      downloadStream.on('end', () => resolve());
    });

    return {
      data: Buffer.concat(chunks),
      mimeType: fileDoc.metadata?.mimeType,
    };
  } catch (err) {
    console.error('Failed to read file from GridFS:', err);
    return null;
  }
}

export async function addBufferToInvestor(
  investorId: string,
  fileData: { fileName: string; mimeType: string; size: number; buffer: Buffer },
  customTitle?: string
): Promise<{ investor: Investor; file: InvestorFile } | { error: string }> {
  await connectToDatabase();
  const doc = await InvestorModel.findOne({ id: investorId });
  if (!doc) return { error: 'Investor not found' };

  const validation = validateInvestorFileMeta(fileData.fileName, fileData.mimeType, fileData.size);
  if ('error' in validation) return validation;

  const { isPdf, fileExt, mime } = validation;

  // Auto-adapt investor category type if needed
  if (isPdf && doc.type === 'audio') {
    doc.type = 'pdf';
  }

  const storedName = `${randomUUID()}${fileExt}`;
  const buffer = fileData.buffer;

  // Determine user title or clean fallback
  const finalTitle =
    customTitle && customTitle.trim()
      ? customTitle.trim()
      : fileData.fileName.replace(/\.pdf$/i, '').replace(/\.mp3$/i, '').trim();

  // Save raw binary file content to MongoDB (InvestorFileContent for <=14MB, GridFS for >14MB)
  try {
    const titleFilename =
      finalTitle && finalTitle !== fileData.fileName
        ? finalTitle.endsWith(fileExt)
          ? finalTitle
          : `${finalTitle}${fileExt}`
        : null;

    if (buffer.length <= BSON_SAFE_FILE_LIMIT) {
      await InvestorFileContentModel.findOneAndUpdate(
        { filename: storedName },
        { $set: { filename: storedName, data: buffer, mimeType: mime, updatedAt: new Date() } },
        { upsert: true }
      );
      await InvestorFileContentModel.findOneAndUpdate(
        { filename: fileData.fileName },
        { $set: { filename: fileData.fileName, data: buffer, mimeType: mime, updatedAt: new Date() } },
        { upsert: true }
      );
      if (titleFilename) {
        await InvestorFileContentModel.findOneAndUpdate(
          { filename: titleFilename },
          { $set: { filename: titleFilename, data: buffer, mimeType: mime, updatedAt: new Date() } },
          { upsert: true }
        );
      }
    } else {
      await saveToInvestorGridFS(storedName, buffer, mime);
      await saveToInvestorGridFS(fileData.fileName, buffer, mime);
      if (titleFilename) {
        await saveToInvestorGridFS(titleFilename, buffer, mime);
      }
    }
  } catch (err: any) {
    console.error('Failed to write file to MongoDB:', err);
    return { error: 'Failed to upload file to database: ' + err.message };
  }

  // Also try writing to filesystem (will fail silently on Vercel but succeed on local/VPS)
  try {
    const dir = await ensureUploadDir(investorId);
    await fs.writeFile(path.join(dir, storedName), buffer);
    await fs.writeFile(path.join(dir, path.basename(fileData.fileName)), buffer);
  } catch (err) {
    console.warn('Silent warning: Failed to write file to local filesystem:', err);
  }

  const stored: InvestorFile = {
    id: randomUUID(),
    originalName: fileData.fileName,
    storedName,
    url: `/uploads/investors/${investorId}/${storedName}`,
    mimeType: mime,
    size: fileData.size,
    title: finalTitle,
  };

  // Place newest uploaded documents at the top of the list
  doc.files.unshift(stored);
  doc.updatedAt = new Date();
  await doc.save();

  // Try to write to local JSON for fallback asynchronously
  readInvestors().then(writeInvestors).catch(() => {});

  const updatedInvestor: Investor = {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent || '',
    files: doc.files.map((f: any) => ({
      id: f.id,
      originalName: f.originalName,
      storedName: f.storedName,
      url: f.url,
      mimeType: f.mimeType,
      size: f.size,
      title: f.title,
    })),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };

  return { investor: updatedInvestor, file: stored };
}

export async function addFileToInvestor(
  investorId: string,
  file: File,
  customTitle?: string
): Promise<{ investor: Investor; file: InvestorFile } | { error: string }> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return addBufferToInvestor(
    investorId,
    {
      fileName: file.name,
      mimeType: file.type,
      size: file.size || buffer.length,
      buffer,
    },
    customTitle
  );
}

export async function updateInvestorFileTitle(
  investorId: string,
  fileId: string,
  newTitle: string
): Promise<{ investor: Investor; file: InvestorFile } | { error: string }> {
  if (!newTitle || !newTitle.trim()) {
    return { error: 'Document name cannot be empty' };
  }

  await connectToDatabase();
  const doc = await InvestorModel.findOne({ id: investorId });
  if (!doc) return { error: 'Section not found' };

  const fileItem = doc.files.find((f: any) => f.id === fileId);
  if (!fileItem) return { error: 'Document not found' };

  fileItem.title = newTitle.trim();
  doc.updatedAt = new Date().toISOString();
  await doc.save();

  readInvestors().then(writeInvestors).catch(() => {});

  const updatedInvestor: Investor = {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent || '',
    files: doc.files.map((f: any) => ({
      id: f.id,
      originalName: f.originalName,
      storedName: f.storedName,
      url: f.url,
      mimeType: f.mimeType,
      size: f.size,
      title: f.title
    })),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
  };

  return {
    investor: updatedInvestor,
    file: {
      id: fileItem.id,
      originalName: fileItem.originalName,
      storedName: fileItem.storedName,
      url: fileItem.url,
      mimeType: fileItem.mimeType,
      size: fileItem.size,
      title: fileItem.title
    }
  };
}

export async function getOrCreateSection(
  title: string,
  parent?: string,
  type?: InvestorFileType
): Promise<Investor> {
  const cleanTitle = title.trim();
  await connectToDatabase();

  const all = await readInvestors();
  const matched = all.find((inv) => doSectionTitlesMatch(inv.title, cleanTitle));
  if (matched) {
    return matched;
  }

  const predefined = ALL_PREDEFINED_SECTIONS.find((p) =>
    doSectionTitlesMatch(p.title, cleanTitle)
  );

  const newId = predefined?.id || randomUUID();
  const newParent = (parent !== undefined ? parent : predefined?.parent) || '';
  const newType = type || predefined?.type || 'pdf';

  const doc = await InvestorModel.create({
    id: newId,
    title: predefined?.title || cleanTitle,
    type: newType,
    parent: newParent,
    files: [],
  });

  readInvestors().then(writeInvestors).catch(() => {});

  return {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent,
    files: [],
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
  };
}

export async function removeFileFromInvestor(
  investorId: string,
  fileId: string
): Promise<Investor | null> {
  await connectToDatabase();
  const doc = await InvestorModel.findOne({ id: investorId });
  if (!doc) return null;

  const file = doc.files.find((f: any) => f.id === fileId);
  if (!file) {
    return {
      id: doc.id,
      title: doc.title,
      type: doc.type as InvestorFileType,
      parent: doc.parent || '',
      files: doc.files.map((f: any) => ({
        id: f.id,
        originalName: f.originalName,
        storedName: f.storedName,
        url: f.url,
        mimeType: f.mimeType,
        size: f.size,
        title: f.title
      })),
      updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
    };
  }

  // Remove raw file data from MongoDB & GridFS
  try {
    await InvestorFileContentModel.deleteOne({ filename: file.storedName });
    await deleteFromInvestorGridFS([file.storedName, file.originalName].filter(Boolean));
  } catch (err) {
    console.error('Failed to delete file from MongoDB:', err);
  }

  // Try to remove from filesystem (ignores EROFS / ENOENT silently)
  const filePath = path.join(UPLOAD_DIR, investorId, file.storedName);
  try {
    await fs.rm(filePath, { force: true });
  } catch (err) {
    console.warn(`Failed to delete physical file ${filePath}:`, err);
  }

  doc.files = doc.files.filter((f: any) => f.id !== fileId);
  doc.updatedAt = new Date().toISOString();
  await doc.save();

  // Try to write to local JSON for fallback asynchronously
  readInvestors().then(writeInvestors).catch(() => {});

  return {
    id: doc.id,
    title: doc.title,
    type: doc.type as InvestorFileType,
    parent: doc.parent || '',
    files: doc.files.map((f: any) => ({
      id: f.id,
      originalName: f.originalName,
      storedName: f.storedName,
      url: f.url,
      mimeType: f.mimeType,
      size: f.size,
      title: f.title
    })),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString()
  };
}
