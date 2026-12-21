import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import NewsArticle from '@/models/NewsArticle';
import { DEFAULT_NEWS } from '@/lib/news-utils';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const normalized = decodeURIComponent(slug).trim();

  try {
    await connectToDatabase();
    const doc: any = await NewsArticle.findOne({ slug: normalized })
      .select('imagePath')
      .lean();

    const imagePath: string =
      doc?.imagePath ||
      DEFAULT_NEWS.find((a) => a.slug === normalized)?.imagePath ||
      '/news/news_1.jpeg';

    if (imagePath.startsWith('data:')) {
      const marker = ';base64,';
      const markerIdx = imagePath.indexOf(marker);
      if (markerIdx > 5) {
        const mimeType = imagePath.slice(5, markerIdx) || 'image/jpeg';
        const base64Data = imagePath.slice(markerIdx + marker.length).trim();
        const buffer = Buffer.from(base64Data, 'base64');
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': mimeType,
            'Content-Length': String(buffer.length),
            'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
          },
        });
      }
    }

    const targetUrl = imagePath.startsWith('http')
      ? imagePath
      : new URL(imagePath.startsWith('/') ? imagePath : `/${imagePath}`, request.url).toString();
    return NextResponse.redirect(targetUrl, 302);
  } catch (err) {
    console.error(`Failed to serve news image for "${slug}":`, err);
    return NextResponse.redirect(new URL('/news/news_1.jpeg', request.url), 302);
  }
}
