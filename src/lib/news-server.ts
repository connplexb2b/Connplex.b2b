import { connectToDatabase } from '@/lib/db';
import NewsArticle from '@/models/NewsArticle';
import { cleanArticleBody, DEFAULT_NEWS, NewsArticleItem } from '@/lib/news-utils';

function resolveDisplayImagePath(slug: string, imagePath?: string): string {
  if (!imagePath) return '/news/news_1.jpeg';
  if (imagePath.startsWith('data:')) {
    return `/api/news-image/${encodeURIComponent(slug)}`;
  }
  return imagePath;
}

const IMAGE_PATH_PROJECTION = {
  $cond: [
    { $eq: [{ $substrBytes: [{ $ifNull: ['$imagePath', ''] }, 0, 5] }, 'data:'] },
    { $concat: ['/api/news-image/', '$slug'] },
    {
      $cond: [
        { $gt: [{ $strLenBytes: { $ifNull: ['$imagePath', ''] } }, 0] },
        '$imagePath',
        '/news/news_1.jpeg',
      ],
    },
  ],
};

function serializeArticle(doc: any, includeBody = true): NewsArticleItem {
  const slug = doc.slug;
  return {
    _id: doc._id ? String(doc._id) : undefined,
    slug,
    title: doc.title,
    date: doc.date,
    shortDesc: doc.shortDesc || '',
    imagePath: resolveDisplayImagePath(slug, doc.imagePath),
    body: includeBody ? cleanArticleBody(doc.body) : '',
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

export async function getNewsListItems(): Promise<NewsArticleItem[]> {
  try {
    await connectToDatabase();
    await ensureNewsSeeded();
    const docs = await NewsArticle.aggregate([
      { $match: { isActive: true } },
      { $sort: { order: 1, createdAt: -1 } },
      {
        $project: {
          slug: 1,
          title: 1,
          date: 1,
          shortDesc: 1,
          imagePath: IMAGE_PATH_PROJECTION,
          isActive: 1,
          order: 1,
          buttonText: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ]);
    return docs.map((doc) => serializeArticle(doc, false));
  } catch (err) {
    console.error('Failed to fetch news list items:', err);
    return DEFAULT_NEWS;
  }
}

export async function getRelatedNewsArticles(
  excludeSlug: string,
  limit = 4
): Promise<NewsArticleItem[]> {
  try {
    await connectToDatabase();
    const docs = await NewsArticle.aggregate([
      { $match: { isActive: true, slug: { $ne: excludeSlug } } },
      { $sort: { order: 1, createdAt: -1 } },
      { $limit: limit },
      {
        $project: {
          slug: 1,
          title: 1,
          date: 1,
          shortDesc: 1,
          imagePath: IMAGE_PATH_PROJECTION,
          isActive: 1,
          order: 1,
        },
      },
    ]);
    return docs.map((doc) => serializeArticle(doc, false));
  } catch (err) {
    console.error('Failed to fetch related news articles:', err);
    return DEFAULT_NEWS.filter((a) => a.slug !== excludeSlug).slice(0, limit);
  }
}

export async function getActiveNewsSlugsForSitemap(): Promise<
  Array<{ slug: string; updatedAt?: string }>
> {
  try {
    await connectToDatabase();
    await ensureNewsSeeded();
    const docs = await NewsArticle.find({ isActive: true })
      .sort({ order: 1, createdAt: -1 })
      .select('slug updatedAt')
      .lean();
    return docs.map((doc: any) => ({
      slug: doc.slug,
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
    }));
  } catch (err) {
    console.error('Failed to fetch news slugs for sitemap:', err);
    return DEFAULT_NEWS.map((a) => ({ slug: a.slug }));
  }
}

export async function getNewsArticleBySlug(slug: string): Promise<NewsArticleItem | null> {
  const normalized = decodeURIComponent(slug).trim();
  try {
    await connectToDatabase();
    await ensureNewsSeeded();
    const docs = await NewsArticle.aggregate([
      { $match: { slug: normalized, isActive: true } },
      { $limit: 1 },
      {
        $project: {
          slug: 1,
          title: 1,
          date: 1,
          shortDesc: 1,
          imagePath: IMAGE_PATH_PROJECTION,
          body: 1,
          isActive: 1,
          order: 1,
          buttonText: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ]);
    if (docs.length > 0) {
      return serializeArticle(docs[0], true);
    }
    return null;
  } catch (err) {
    console.error(`Failed to fetch news article for slug "${slug}":`, err);
    const fallback = DEFAULT_NEWS.find((article) => article.slug === normalized);
    return fallback ? { ...fallback, body: cleanArticleBody(fallback.body) } : null;
  }
}
