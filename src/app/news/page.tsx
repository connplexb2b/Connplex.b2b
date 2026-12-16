'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import './news.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { getApiUrl } from '@/utils/api';
import { DEFAULT_NEWS, NewsArticleItem } from '@/lib/news-utils';

const NewsPage = () => {
  const [articles, setArticles] = useState<NewsArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);
  const [newsletterSuccess, setNewsletterSuccess] = useState(false);

  useEffect(() => {
    const fetchNews = async () => {
      try {
        const res = await fetch('/api/admin/news');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setArticles(data);
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        console.error('Failed to fetch news:', err);
      }
      setArticles(DEFAULT_NEWS);
      setLoading(false);
    };
    fetchNews();
  }, []);

  const handleSubscribeSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmittingNewsletter(true);

    const form = e.currentTarget;
    const emailInput = form.querySelector('.newsletter-input') as HTMLInputElement;
    const email = emailInput?.value;

    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/forms/newsletter`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Subscription failed. Please try again.');
      }

      setNewsletterSuccess(true);
    } catch (err: any) {
      console.error('Newsletter subscription error:', err);
      alert(err.message || 'Unable to join newsletter at this time. Please try again.');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  return (
    <>
      <Header />
      <div className="news-page-wrapper">
        <section className="hero-section" aria-label="News & Promotions Hero">
          <div className="hero-bg-wrapper">
            <img
              src="/news/top_image.jpeg"
              alt="Connplex Premium Cinema Lobby Lounge"
              className="hero-bg-img"
            />
            <div className="hero-overlay"></div>
          </div>

          <div className="hero-container">
            <div className="hero-text-column">
              <span className="section-subtitle">NEWS &amp; UPCOMING PROMOTIONS</span>
              <h1 className="hero-title">
                STAY UPDATED.<br />
                <span className="gold-text">STAY INSPIRED.</span>
              </h1>
              <div className="hero-divider"></div>
              <p className="hero-desc">
                Discover the latest from Connplex Cinemas — exciting announcements, special offers,
                and experiences designed for you.
              </p>
            </div>
          </div>
        </section>

        <main className="page-wrapper">
          <section className="news-section" id="news-section" aria-labelledby="latest-news-title">
            <div className="news-header">
              <div className="title-with-line">
                <h2 className="section-title" id="latest-news-title">LATEST NEWS</h2>
                <span className="gold-line" aria-hidden="true"></span>
              </div>
              <button
                className="btn-outline-news"
                onClick={() => {
                  document.getElementById('news-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                VIEW ALL NEWS <span className="arrow">→</span>
              </button>
            </div>

            <div className="news-grid">
              {loading ? (
                <p
                  style={{
                    gridColumn: '1/-1',
                    textAlign: 'center',
                    padding: '4rem',
                    color: 'var(--text-muted)',
                    fontSize: '1.1rem',
                    letterSpacing: '2px',
                  }}
                >
                  LOADING LATEST NEWS...
                </p>
              ) : articles.length === 0 ? (
                <p
                  style={{
                    gridColumn: '1/-1',
                    textAlign: 'center',
                    padding: '4rem',
                    color: 'var(--text-muted)',
                    fontSize: '1.1rem',
                    letterSpacing: '1px',
                  }}
                >
                  NO NEWS ARTICLES AVAILABLE AT THE MOMENT.
                </p>
              ) : (
                articles.map((article) => (
                  <Link
                    key={article.slug}
                    href={`/news/${article.slug}`}
                    prefetch={false}
                    className="news-card"
                    data-news-id={article.slug}
                    aria-label={`Read more about ${article.title}`}
                  >
                    <div className="news-card-image-wrapper">
                      <img
                        src={article.imagePath || '/news/news_1.jpeg'}
                        alt={article.title}
                        className="news-card-img"
                      />
                      <div className="card-overlay"></div>
                    </div>
                    <div className="news-card-content">
                      <time className="news-card-date">{article.date}</time>
                      <h3 className="news-card-title">{article.title}</h3>
                      <p className="news-card-desc">{article.shortDesc}</p>
                      <div className="news-card-footer">
                        <span className="news-card-arrow" aria-hidden="true">→</span>
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="newsletter-section" id="newsletter-section" aria-labelledby="newsletter-title">
            <div className="newsletter-card">
              <div className="newsletter-content">
                <h2 className="newsletter-title" id="newsletter-title">
                  JOIN THE LUXURY CINEMA CLUB
                </h2>
                <p className="newsletter-desc">
                  Subscribe to receive early notifications of special ticket offers, premium
                  launches, and private VIP cinema updates straight to your inbox.
                </p>

                {!newsletterSuccess ? (
                  <form
                    className="newsletter-form"
                    id="news-subscribe-form"
                    onSubmit={handleSubscribeSubmit}
                    noValidate
                  >
                    <div className="form-group-row">
                      <input
                        type="email"
                        className="newsletter-input"
                        placeholder="ENTER YOUR EMAIL ADDRESS"
                        aria-label="Email address for subscription"
                        required
                      />
                      <button
                        type="submit"
                        className="btn-solid btn-subscribe"
                        disabled={submittingNewsletter}
                      >
                        {submittingNewsletter ? 'JOINING...' : 'SUBSCRIBE NOW'}{' '}
                        <span className="btn-arrow">→</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div
                    className="subscription-success"
                    id="subscription-success"
                    style={{ display: 'flex' }}
                    role="alert"
                  >
                    <svg
                      className="success-check"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                    <span>
                      WELCOME! YOU HAVE SUCCESSFULLY SUBSCRIBED TO CONNPLEX PRIVILEGES.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
      <Footer />
    </>
  );
};

export default NewsPage;
