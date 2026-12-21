'use client';

import React, { useEffect, useState } from 'react';
import { getApiUrl } from '@/utils/api';

interface ArticleConnectActionsProps {
  buttonText?: string;
  articleTitle: string;
}

export default function ArticleConnectActions({
  buttonText = "LET'S CONNECT",
  articleTitle,
}: ArticleConnectActionsProps) {
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [enquirySuccess, setEnquirySuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (isConnectModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isConnectModalOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsConnectModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmittingEnquiry(true);

    const form = e.currentTarget;
    const fullName = (form.querySelector('#connect-name') as HTMLInputElement)?.value;
    const email = (form.querySelector('#connect-email') as HTMLInputElement)?.value;
    const phone = (form.querySelector('#connect-phone') as HTMLInputElement)?.value;
    const subject = (form.querySelector('#connect-interest') as HTMLSelectElement)?.value;
    const message = (form.querySelector('#connect-message') as HTMLTextAreaElement)?.value;

    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/forms/general-inquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          subject,
          message: `[Article: ${articleTitle}]\n${message}`,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Submission failed. Please try again.');
      }

      setEnquirySuccess(true);
      const modalContainer = document.querySelector('.modal-container-small');
      if (modalContainer) {
        modalContainer.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      console.error('Enquiry submission error:', err);
      alert(err.message || 'Unable to process your enquiry at this time. Please try again.');
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  return (
    <>
      <div className="modal-action-row" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className="btn-solid"
          onClick={() => setIsConnectModalOpen(true)}
        >
          {buttonText || "LET'S CONNECT"} <span className="btn-arrow">→</span>
        </button>

        <button
          type="button"
          className="btn-outline"
          onClick={handleCopyLink}
        >
          {copiedLink ? 'LINK COPIED' : 'SHARE ARTICLE'}
        </button>
      </div>

      <div
        className={`news-modal ${isConnectModalOpen ? 'active' : ''}`}
        id="connect-modal"
        aria-hidden={!isConnectModalOpen}
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-modal-title"
      >
        <div
          className="news-modal-overlay"
          id="connect-modal-overlay"
          onClick={() => setIsConnectModalOpen(false)}
        ></div>
        <div className="modal-container modal-container-small">
          <button
            className="news-modal-close-btn"
            id="connect-modal-close-btn"
            aria-label="Close modal"
            onClick={() => setIsConnectModalOpen(false)}
          >
            ×
          </button>
          <div className="modal-details-content">
            <h2 className="modal-title" id="connect-modal-title">LET'S CONNECT</h2>
            <p className="connect-subtitle">
              Have a question or looking to book a premium event? Complete this short enquiry form,
              and our VIP concierge will reach out to you within 24 hours.
            </p>

            {!enquirySuccess ? (
              <form className="connect-form" id="connect-form" onSubmit={handleConnectSubmit} noValidate>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="connect-name">YOUR FULL NAME</label>
                    <input type="text" id="connect-name" placeholder="John Doe" required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="connect-email">EMAIL ADDRESS</label>
                    <input type="email" id="connect-email" placeholder="john@example.com" required />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="connect-phone">PHONE NUMBER</label>
                    <input type="tel" id="connect-phone" placeholder="+91 99999 99999" required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="connect-interest">INTERESTED IN</label>
                    <select id="connect-interest" required defaultValue="">
                      <option value="" disabled>SELECT REASON</option>
                      <option value="Private Booking">Private Screening Booking</option>
                      <option value="Franchise">Franchise Inquiry</option>
                      <option value="Privilege Card">Privilege Membership</option>
                      <option value="General Support">General Cinema Feedback</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="connect-message">ENQUIRY DETAILS</label>
                  <textarea
                    id="connect-message"
                    rows={4}
                    placeholder="How can our concierge assist you today?"
                    required
                  ></textarea>
                </div>
                <button
                  type="submit"
                  className="btn-solid btn-submit-connect"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={submittingEnquiry}
                >
                  {submittingEnquiry ? 'TRANSMITTING ENQUIRY...' : 'SUBMIT VIP INQUIRY'}{' '}
                  <span className="btn-arrow">→</span>
                </button>
              </form>
            ) : (
              <div
                className="connect-success"
                id="connect-success"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: '1.5rem',
                  padding: '2rem 0',
                }}
              >
                <div
                  className="success-icon-wrapper"
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(223, 185, 115, 0.1)',
                    border: '1px solid var(--gold-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--gold-primary)',
                  }}
                >
                  <svg
                    width="30"
                    height="30"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12"></polyline>
                  </svg>
                </div>
                <h3
                  className="success-title"
                  style={{
                    color: 'var(--text-white)',
                    fontSize: '1.4rem',
                    letterSpacing: '1px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                  }}
                >
                  Inquiry Submitted
                </h3>
                <p
                  className="success-message"
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.9rem',
                    lineHeight: 1.6,
                    maxWidth: '360px',
                  }}
                >
                  Your VIP details have been securely transmitted to our corporate desk. An executive
                  curator will call or email you shortly.
                </p>
                <button
                  type="button"
                  className="btn-outline"
                  id="btn-connect-success-close"
                  onClick={() => {
                    setIsConnectModalOpen(false);
                    setEnquirySuccess(false);
                  }}
                  style={{ marginTop: '1rem' }}
                >
                  CLOSE WINDOW
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
