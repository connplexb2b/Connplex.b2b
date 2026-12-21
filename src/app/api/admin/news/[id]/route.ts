import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import NewsArticle from '@/models/NewsArticle';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/admin-auth';
import { cleanArticleBody, slugifyNewsTitle } from '@/lib/news-utils';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    if (body.body) {
      body.body = cleanArticleBody(body.body);
    }
    if (typeof body.slug === 'string') {
      const normalizedSlug = slugifyNewsTitle(body.slug);
      if (!normalizedSlug) {
        return NextResponse.json({ error: 'A valid URL slug is required' }, { status: 400 });
      }
      body.slug = normalizedSlug;
    }

    await connectToDatabase();
    const article = await NewsArticle.findByIdAndUpdate(id, body, { new: true });
    if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(article);
  } catch (err: any) {
    if (err?.code === 11000) {
      return NextResponse.json(
        { error: 'An article with this URL slug already exists. Please use a unique slug.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();
  try {
    const { id } = await params;
    await connectToDatabase();
    const article = await NewsArticle.findByIdAndDelete(id);
    if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
