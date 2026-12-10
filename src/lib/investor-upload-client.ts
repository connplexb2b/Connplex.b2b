import type { Investor, InvestorFile } from '@/lib/media-utils';

// Keep individual requests well below Vercel's 4.5MB serverless payload limit
const CHUNK_THRESHOLD_BYTES = Math.floor(2.5 * 1024 * 1024);
const CHUNK_SIZE_BYTES = 2 * 1024 * 1024;

export async function parseApiError(res: Response, fallback: string): Promise<string> {
  const raw = await res.text().catch(() => '');
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error) return String(parsed.error);
      if (parsed?.message) return String(parsed.message);
    } catch {
      if (res.status === 413) {
        return 'File payload exceeded the server request size limit (HTTP 413).';
      }
      return `${fallback} (HTTP ${res.status}): ${raw.slice(0, 140)}`;
    }
  }
  return `${fallback} (HTTP ${res.status})`;
}

function generateUploadId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `up-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface UploadInvestorFileParams {
  file: File;
  title?: string;
  investorId?: string;
  sectionTitle?: string;
  parent?: string;
  onProgress?: (percent: number) => void;
}

export interface UploadInvestorFileResult {
  success: boolean;
  investor: Investor;
  file: InvestorFile;
  message?: string;
}

export async function uploadInvestorFile(
  params: UploadInvestorFileParams
): Promise<UploadInvestorFileResult> {
  const { file, title, investorId, sectionTitle, parent, onProgress } = params;

  if (file.size <= CHUNK_THRESHOLD_BYTES) {
    const formData = new FormData();
    formData.append('file', file);
    if (title && title.trim()) {
      formData.append('title', title.trim());
    }

    let endpoint = '';
    if (investorId) {
      endpoint = `/api/admin/investors/${investorId}/upload`;
    } else {
      endpoint = '/api/admin/investors/upload';
      if (sectionTitle) formData.append('sectionTitle', sectionTitle.trim());
      if (parent) formData.append('parent', parent.trim());
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Upload failed'));
    }

    onProgress?.(100);
    return (await res.json()) as UploadInvestorFileResult;
  }

  // Chunked upload for files > 2.5MB
  const uploadId = generateUploadId();
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE_BYTES);
  let finalResponse: UploadInvestorFileResult | null = null;

  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    const start = chunkIndex * CHUNK_SIZE_BYTES;
    const end = Math.min(start + CHUNK_SIZE_BYTES, file.size);
    const chunkBlob = file.slice(start, end);

    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', String(chunkIndex));
    formData.append('totalChunks', String(totalChunks));
    formData.append('fileName', file.name);
    formData.append('mimeType', file.type || 'application/pdf');
    formData.append('totalSize', String(file.size));
    if (title && title.trim()) formData.append('title', title.trim());
    if (investorId) formData.append('investorId', investorId);
    if (sectionTitle) formData.append('sectionTitle', sectionTitle.trim());
    if (parent) formData.append('parent', parent.trim());
    formData.append('chunk', chunkBlob, file.name);

    const res = await fetch('/api/admin/investors/upload-chunk', {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Chunk upload failed'));
    }

    const data = await res.json();
    onProgress?.(Math.round(((chunkIndex + 1) / totalChunks) * 100));

    if (chunkIndex === totalChunks - 1) {
      finalResponse = data as UploadInvestorFileResult;
    }
  }

  if (!finalResponse || !finalResponse.investor) {
    throw new Error('Upload did not complete cleanly. Please try again.');
  }

  return finalResponse;
}
