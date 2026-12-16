import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import NewsArticle from '@/models/NewsArticle';
import { isAdminAuthenticated, unauthorizedResponse } from '@/lib/admin-auth';
import { cleanArticleBody, DEFAULT_NEWS, slugifyNewsTitle } from '@/lib/news-utils';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await connectToDatabase();

    // Auto-seed if empty
    const count = await NewsArticle.countDocuments();
    if (count === 0) {
      await NewsArticle.insertMany(DEFAULT_NEWS);
    }

    const { searchParams } = new URL(request.url);
    const getAll = searchParams.get('all') === 'true';

    const filter = getAll ? {} : { isActive: true };
    const articles = await NewsArticle.find(filter).sort({ order: 1, createdAt: -1 }).lean();
    const sanitizedArticles = articles.map((article: any) => ({
      ...article,
      body: cleanArticleBody(article.body),
    }));
    return NextResponse.json(sanitizedArticles);
  } catch (err: any) {
    console.error("News GET api error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();
  try {
    const body = await request.json().catch(() => ({}));
    if (body.body) {
      body.body = cleanArticleBody(body.body);
    }
    const rawSlug = typeof body.slug === 'string' && body.slug.trim() ? body.slug : body.title || '';
    const normalizedSlug = slugifyNewsTitle(rawSlug);
    if (!normalizedSlug) {
      return NextResponse.json({ error: 'A valid URL slug is required' }, { status: 400 });
    }
    body.slug = normalizedSlug;

    await connectToDatabase();
    const article = await NewsArticle.create(body);
    return NextResponse.json(article, { status: 201 });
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
