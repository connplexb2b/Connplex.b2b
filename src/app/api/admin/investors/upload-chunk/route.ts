import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/admin-auth';
import { InvestorUploadChunk } from '@/models/InvestorUploadChunk';
import {
  addBufferToInvestor,
  getInvestor,
  getOrCreateSection,
  validateInvestorFileMeta,
} from '@/lib/admin-investors';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const formData = await request.formData();
    const uploadId = String(formData.get('uploadId') || '').trim();
    const chunkIndex = parseInt(String(formData.get('chunkIndex') || '-1'), 10);
    const totalChunks = parseInt(String(formData.get('totalChunks') || '0'), 10);
    const fileName = String(formData.get('fileName') || '').trim();
    const mimeType = String(formData.get('mimeType') || '').trim();
    const totalSize = parseInt(String(formData.get('totalSize') || '0'), 10);
    const title = formData.get('title') ? String(formData.get('title')).trim() : undefined;
    const investorId = formData.get('investorId') ? String(formData.get('investorId')).trim() : '';
    const sectionTitle = formData.get('sectionTitle') ? String(formData.get('sectionTitle')).trim() : '';
    const parent = formData.get('parent') ? String(formData.get('parent')).trim() : '';
    const chunkBlob = formData.get('chunk');

    if (!uploadId || Number.isNaN(chunkIndex) || chunkIndex < 0 || totalChunks < 1 || chunkIndex >= totalChunks) {
      return NextResponse.json({ error: 'Invalid chunk upload parameters' }, { status: 400 });
    }

    if (!fileName) {
      return NextResponse.json({ error: 'File name is required' }, { status: 400 });
    }

    if (!investorId && !sectionTitle) {
      return NextResponse.json({ error: 'Target investor section is required' }, { status: 400 });
    }

    if (!chunkBlob || typeof (chunkBlob as any).arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Chunk payload is missing' }, { status: 400 });
    }

    const metaValidation = validateInvestorFileMeta(fileName, mimeType, totalSize);
    if ('error' in metaValidation) {
      return NextResponse.json({ error: metaValidation.error }, { status: 400 });
    }

    const chunkBuffer = Buffer.from(await (chunkBlob as Blob).arrayBuffer());
    if (chunkBuffer.length === 0) {
      return NextResponse.json({ error: 'Empty chunk received' }, { status: 400 });
    }

    await connectToDatabase();

    await InvestorUploadChunk.findOneAndUpdate(
      { uploadId, chunkIndex },
      {
        $set: {
          uploadId,
          chunkIndex,
          totalChunks,
          data: chunkBuffer,
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    if (chunkIndex < totalChunks - 1) {
      return NextResponse.json({
        success: true,
        complete: false,
        chunkIndex,
        totalChunks,
      });
    }

    // Final chunk: assemble buffer in order
    const storedChunks = await InvestorUploadChunk.find({ uploadId })
      .sort({ chunkIndex: 1 })
      .lean();

    if (storedChunks.length !== totalChunks) {
      return NextResponse.json(
        { error: `Incomplete upload: received ${storedChunks.length} of ${totalChunks} chunks` },
        { status: 400 }
      );
    }

    const buffers = storedChunks.map((c: any) =>
      Buffer.isBuffer(c.data) ? c.data : Buffer.from(c.data.buffer || c.data)
    );
    const fullBuffer = Buffer.concat(buffers);

    let targetInvestor = investorId ? await getInvestor(investorId) : null;
    if (!targetInvestor && sectionTitle) {
      targetInvestor = await getOrCreateSection(sectionTitle, parent);
    }

    if (!targetInvestor) {
      await InvestorUploadChunk.deleteMany({ uploadId });
      return NextResponse.json({ error: 'Investor section not found' }, { status: 404 });
    }

    const result = await addBufferToInvestor(
      targetInvestor.id,
      {
        fileName,
        mimeType,
        size: fullBuffer.length,
        buffer: fullBuffer,
      },
      title
    );

    await InvestorUploadChunk.deleteMany({ uploadId });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      complete: true,
      investor: result.investor,
      file: result.file,
      message: `Document "${result.file.title}" uploaded successfully to "${targetInvestor.title}".`,
    });
  } catch (error: any) {
    console.error('Error in chunked investor upload:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
