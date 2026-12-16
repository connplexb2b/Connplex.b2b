import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ArticleConnectActions from './ArticleConnectActions';
import { getActiveNewsArticles, getNewsArticleBySlug } from '@/lib/news-server';
import { cleanArticleBody, stripHtmlToText } from '@/lib/news-utils';
import '../news.css';

export const dynamic = 'force-dynamic';

const SITE_URL = 'https://www.theconnplex.com';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getNewsArticleBySlug(slug);

  if (!article) {
    return {
      title: 'Article Not Found | Connplex Cinemas',
      description: 'The requested news article could not be found.',
    };
  }

  const description =
    article.shortDesc?.trim() || stripHtmlToText(article.body || '', 160);
  const canonicalUrl = `${SITE_URL}/news/${article.slug}`;
  const ogImage =
    article.imagePath && !article.imagePath.startsWith('data:')
      ? article.imagePath.startsWith('http')
        ? article.imagePath
        : `${SITE_URL}${article.imagePath.startsWith('/') ? '' : '/'}${article.imagePath}`
      : undefined;

  return {
    title: `${article.title} | Connplex Cinemas`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: article.title,
      description,
      type: 'article',
      url: canonicalUrl,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getNewsArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const allArticles = await getActiveNewsArticles();
  const relatedArticles = allArticles
    .filter((item) => item.slug !== article.slug)
    .slice(0, 4);

  return (
    <>
      <Header />
      <div className="news-page-wrapper article-detail-page">
        <main className="article-detail-main">
          <div className="article-breadcrumb-bar">
            <Link href="/news" className="article-back-link">
              <span aria-hidden="true">←</span> BACK TO ALL NEWS
            </Link>
          </div>

          <article className="article-detail-container">
            {article.imagePath && (
              <div className="article-hero-image-wrapper">
                <img
                  src={article.imagePath}
                  alt={article.title}
                  className="article-hero-image"
                />
                <div className="modal-image-overlay"></div>
              </div>
            )}

            <div className="article-details-content">
              <time className="modal-date">{article.date}</time>
              <h1 className="article-detail-title">{article.title}</h1>
              <div
                className="modal-body-text"
                dangerouslySetInnerHTML={{ __html: cleanArticleBody(article.body) }}
              />
              <ArticleConnectActions
                buttonText={article.buttonText}
                articleTitle={article.title}
              />
            </div>
          </article>

          {relatedArticles.length > 0 && (
            <section className="article-related-section" aria-labelledby="more-news-title">
              <div className="news-header">
                <div className="title-with-line">
                  <h2 className="section-title" id="more-news-title">MORE FROM CONNPLEX</h2>
                  <span className="gold-line" aria-hidden="true"></span>
                </div>
                <Link href="/news" className="btn-outline-news">
                  VIEW ALL NEWS <span className="arrow">→</span>
                </Link>
              </div>

              <div className="news-grid">
                {relatedArticles.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/news/${item.slug}`}
                    className="news-card"
                    aria-label={`Read more about ${item.title}`}
                  >
                    <div className="news-card-image-wrapper">
                      <img
                        src={item.imagePath || '/news/news_1.jpeg'}
                        alt={item.title}
                        className="news-card-img"
                      />
                      <div className="card-overlay"></div>
                    </div>
                    <div className="news-card-content">
                      <time className="news-card-date">{item.date}</time>
                      <h3 className="news-card-title">{item.title}</h3>
                      <p className="news-card-desc">{item.shortDesc}</p>
                      <div className="news-card-footer">
                        <span className="news-card-arrow" aria-hidden="true">→</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
      <Footer />
    </>
  );
}
