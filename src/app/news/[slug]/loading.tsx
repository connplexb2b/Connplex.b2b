import React from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import '../news.css';

export default function NewsArticleLoading() {
  return (
    <>
      <Header />
      <div className="news-page-wrapper article-detail-page">
        <main className="article-detail-main">
          <div className="article-details-content" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <p style={{ color: 'var(--gold-primary)', letterSpacing: '3px', fontSize: '0.95rem', fontWeight: 600 }}>
              LOADING ARTICLE...
            </p>
          </div>
        </main>
      </div>
      <Footer />
    </>
  );
}
