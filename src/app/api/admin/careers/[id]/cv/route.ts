import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/admin-auth';
import { CareerCvFile } from '@/models/CareerCvFile';
import mongoose from 'mongoose';
import { ObjectId } from 'mongodb';
import fs from 'fs/promises';
import path from 'path';

export const dynamic = 'force-dynamic';

function getMimeTypeFromFilename(filename: string, fallback?: string): string {
  if (fallback && fallback !== 'application/octet-stream') return fallback;
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return fallback || 'application/octet-stream';
}

function sanitizeDownloadFilename(name: string): string {
  return path.basename(name || 'resume.pdf').replace(/["\r\n]/g, '_');
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Application ID is required' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const inline = searchParams.get('inline') === '1' || searchParams.get('inline') === 'true';

    await connectToDatabase();
    const db = mongoose.connection.db;
    if (!db) throw new Error('Database not connected');

    let queryId: any;
    try {
      queryId = new ObjectId(id);
    } catch {
      queryId = id;
    }

    const app = await db.collection('careerapplications').findOne({ _id: queryId });
    if (!app) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    // 1. Look up binary CV in careercvfiles by applicationId or cvFileId
    const cvLookupQuery: any[] = [{ applicationId: String(app._id) }];
    if (app.cvFileId) {
      cvLookupQuery.push({ fileId: String(app.cvFileId) });
    }

    const cvDoc: any = await CareerCvFile.findOne({ $or: cvLookupQuery }).lean();
    if (cvDoc && cvDoc.data) {
      const rawData = cvDoc.data;
      const buffer = Buffer.isBuffer(rawData)
        ? rawData
        : rawData.buffer
          ? Buffer.from(rawData.buffer)
          : Buffer.from(rawData);

      const safeName = sanitizeDownloadFilename(
        cvDoc.originalName || app.cvFileName || 'resume.pdf'
      );
      const mimeType = getMimeTypeFromFilename(safeName, cvDoc.mimeType);
      const dispositionType = inline && mimeType === 'application/pdf' ? 'inline' : 'attachment';

      return new NextResponse(buffer as any, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Disposition': `${dispositionType}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
          'Content-Length': String(buffer.length),
          'Cache-Control': 'private, no-store',
        },
      });
    }

    // 2. Fallback if cvUrl points to an external URL
    const cvUrl = typeof app.cvUrl === 'string' ? app.cvUrl.trim() : '';
    if (cvUrl.startsWith('http://') || cvUrl.startsWith('https://')) {
      return NextResponse.redirect(cvUrl);
    }

    // 3. Fallback if cvUrl points to a local file in public/uploads
    if (cvUrl.startsWith('/uploads/')) {
      const publicUploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
      const relativeSegments = cvUrl
        .replace(/^\/+uploads\/+/i, '')
        .split('/')
        .filter(Boolean)
        .map(decodeURIComponent);
      const safePath = path.resolve(publicUploadsRoot, ...relativeSegments);
      if (safePath.startsWith(publicUploadsRoot + path.sep)) {
        try {
          const fileBuffer = await fs.readFile(safePath);
          const safeName = sanitizeDownloadFilename(path.basename(safePath));
          const mimeType = getMimeTypeFromFilename(safeName);
          const dispositionType = inline && mimeType === 'application/pdf' ? 'inline' : 'attachment';

          return new NextResponse(fileBuffer as any, {
            status: 200,
            headers: {
              'Content-Type': mimeType,
              'Content-Disposition': `${dispositionType}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
              'Content-Length': String(fileBuffer.length),
              'Cache-Control': 'private, no-store',
            },
          });
        } catch {
          // Continue to 404 below
        }
      }
    }

    return NextResponse.json(
      {
        error:
          'CV file content is unavailable for this application (only the filename was recorded before file uploads were enabled).',
      },
      { status: 404 }
    );
  } catch (err: any) {
    console.error('Failed to download career CV:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
