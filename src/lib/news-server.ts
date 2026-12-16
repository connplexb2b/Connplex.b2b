import { connectToDatabase } from '@/lib/db';
import NewsArticle from '@/models/NewsArticle';
import { cleanArticleBody, DEFAULT_NEWS, NewsArticleItem } from '@/lib/news-utils';

function serializeArticle(doc: any): NewsArticleItem {
  return {
    _id: doc._id ? String(doc._id) : undefined,
    slug: doc.slug,
    title: doc.title,
    date: doc.date,
    shortDesc: doc.shortDesc || '',
    imagePath: doc.imagePath || '',
    body: cleanArticleBody(doc.body),
    isActive: doc.isActive ?? true,
    order: doc.order ?? 0,
    buttonText: doc.buttonText || "LET'S CONNECT",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  };
}

export async function ensureNewsSeeded(): Promise<void> {
  const count = await NewsArticle.countDocuments();
  if (count === 0) {
    await NewsArticle.insertMany(DEFAULT_NEWS);
  }
}

export async function getActiveNewsArticles(): Promise<NewsArticleItem[]> {
  try {
    await connectToDatabase();
    await ensureNewsSeeded();
    const docs = await NewsArticle.find({ isActive: true }).sort({ order: 1, createdAt: -1 }).lean();
    return docs.map(serializeArticle);
  } catch (err) {
    console.error('Failed to fetch active news articles:', err);
    return DEFAULT_NEWS;
  }
}

export async function getNewsArticleBySlug(slug: string): Promise<NewsArticleItem | null> {
  const normalized = decodeURIComponent(slug).trim();
  try {
    await connectToDatabase();
    await ensureNewsSeeded();
    const doc = await NewsArticle.findOne({ slug: normalized, isActive: true }).lean();
    if (doc) {
      return serializeArticle(doc);
    }
    return null;
  } catch (err) {
    console.error(`Failed to fetch news article for slug "${slug}":`, err);
    const fallback = DEFAULT_NEWS.find((article) => article.slug === normalized);
    return fallback ? { ...fallback, body: cleanArticleBody(fallback.body) } : null;
  }
}
