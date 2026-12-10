import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { CareerCvFile } from '@/models/CareerCvFile';
import mongoose from 'mongoose';
import { ObjectId } from 'mongodb';
import { randomUUID } from 'crypto';
import path from 'path';

export const dynamic = 'force-dynamic';

const MAX_CV_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
  'image/jpeg',
  'image/png',
]);

function resolveCvMimeType(ext: string, fileType: string): string {
  if (fileType && fileType !== 'application/octet-stream') return fileType;
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.docx') {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (ext === '.doc') return 'application/msword';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  return 'application/octet-stream';
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || '';

    let fullName = '';
    let email = '';
    let phone = '';
    let position = 'General Application';
    let experience = '';
    let coverLetter = '';
    let cvUrl = '';
    let uploadedFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      fullName = String(formData.get('fullName') || '').trim();
      email = String(formData.get('email') || '').trim().toLowerCase();
      phone = String(formData.get('phone') || '').trim();
      position = String(formData.get('position') || 'General Application').trim() || 'General Application';
      experience = String(formData.get('experience') || '').trim();
      coverLetter = String(formData.get('coverLetter') || '').trim();
      cvUrl = String(formData.get('cvUrl') || '').trim();

      const fileField = formData.get('resume') || formData.get('file');
      if (fileField && typeof (fileField as any).arrayBuffer === 'function' && (fileField as any).size > 0) {
        uploadedFile = fileField as File;
      }
    } else {
      const body = await request.json();
      fullName = String(body.fullName || '').trim();
      email = String(body.email || '').trim().toLowerCase();
      phone = String(body.phone || '').trim();
      position = String(body.position || 'General Application').trim() || 'General Application';
      experience = String(body.experience || '').trim();
      coverLetter = String(body.coverLetter || '').trim();
      cvUrl = String(body.cvUrl || '').trim();
    }

    if (!fullName || !email || !phone) {
      return NextResponse.json(
        { success: false, message: 'Full name, email, and phone number are required.' },
        { status: 400 }
      );
    }

    // Validate uploaded file before touching DB
    let cvBuffer: Buffer | null = null;
    let cvOriginalName = '';
    let cvMimeType = '';
    let cvSize = 0;

    if (uploadedFile) {
      if (uploadedFile.size > MAX_CV_SIZE_BYTES) {
        return NextResponse.json(
          { success: false, message: 'Resume file exceeds the 10MB size limit.' },
          { status: 400 }
        );
      }

      const ext = path.extname(uploadedFile.name || '').toLowerCase();
      const mime = (uploadedFile.type || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIME_TYPES.has(mime)) {
        return NextResponse.json(
          { success: false, message: 'Unsupported file format. Please upload a PDF, DOC, or DOCX resume.' },
          { status: 400 }
        );
      }

      cvOriginalName = path.basename(uploadedFile.name || 'resume.pdf');
      cvMimeType = resolveCvMimeType(ext, mime);
      cvSize = uploadedFile.size;
      cvBuffer = Buffer.from(await uploadedFile.arrayBuffer());
    }

    // Connect to database
    await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection failed');
    }

    const applicationObjectId = new ObjectId();
    const applicationIdStr = applicationObjectId.toHexString();
    let cvFileId = '';

    if (cvBuffer) {
      cvFileId = randomUUID();
      await CareerCvFile.create({
        fileId: cvFileId,
        applicationId: applicationIdStr,
        originalName: cvOriginalName,
        mimeType: cvMimeType,
        size: cvSize,
        data: cvBuffer,
      });
      cvUrl = `/api/admin/careers/${applicationIdStr}/cv`;
    }

    const docToInsert: Record<string, any> = {
      _id: applicationObjectId,
      fullName,
      email,
      phone,
      position,
      experience,
      coverLetter,
      cvUrl,
      status: 'New',
      notes: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (cvFileId) {
      docToInsert.cvFileId = cvFileId;
      docToInsert.cvFileName = cvOriginalName;
      docToInsert.cvMimeType = cvMimeType;
      docToInsert.cvSize = cvSize;
    }

    const result = await db.collection('careerapplications').insertOne(docToInsert);

    return NextResponse.json(
      {
        success: true,
        message: 'Career application submitted successfully',
        data: { insertedId: result.insertedId, cvUrl },
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Failed to store career application:', err);
    return NextResponse.json(
      {
        success: false,
        message: err.message || 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
