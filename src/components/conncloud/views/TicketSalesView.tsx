'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch, dateRangeToQuery, formatINR } from '../../../lib/conncloudClient';

interface TicketSalesViewProps {
  selectedCinemaId: string;
  selectedDateRange: string;
  triggerNotification: (msg: string) => void;
  initialSubSection?: string;
}

export type TicketSalesSubSection = 'sales' | 'channels' | 'refunds' | 'record';

interface TicketTx {
  bookingRef: string;
  businessDate: string;
  showTime: string;
  movieTitle: string;
  screenName: string;
  seatCount: number;
  seats: string[];
  channel: string;
  paymentMethod: string;
  amount: number;
  discount: number;
  status: string;
}

interface TicketsPayload {
  cinema: { canonicalId: string; name: string };
  pagination: { page: number; limit: number; total: number; totalPages: number };
  summary: {
    ledgerCount: number;
    grossTicketRevenue: number;
    ticketsSold: number;
    totalDiscounts: number;
    refundCount: number;
    refundAmount: number;
    complimentarySeats: number;
  };
  channelBreakdown: { channel: string; transactions: number; seats: number; revenue: number }[];
  dailyChannelTotals: { counter: number; bookMyShow: number; website: number; other: number };
  paymentBreakdown: { method: string; transactions: number; revenue: number }[];
  transactions: TicketTx[];
}

export default function TicketSalesView({
  selectedCinemaId,
  selectedDateRange,
  triggerNotification,
  initialSubSection,
}: TicketSalesViewProps) {
  const resolveTab = (s?: string): TicketSalesSubSection => {
    const low = String(s || '').toLowerCase();
    if (low.includes('refund') || low.includes('cancel') || low.includes('comp')) return 'refunds';
    if (low.includes('online') || low.includes('counter') || low.includes('kiosk') || low.includes('payment')) return 'channels';
    return 'sales';
  };

  const [tab, setTab] = useState<TicketSalesSubSection>(() => resolveTab(initialSubSection));
  const [data, setData] = useState<TicketsPayload | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    movieTitle: '',
    screenName: 'Screen 1',
    showTime: '18:30',
    seatCount: 2,
    channel: 'Counter / POS',
    paymentMethod: 'UPI',
    amount: '',
    discount: '0',
    status: 'Confirmed',
  });

  useEffect(() => {
    if (initialSubSection) setTab(resolveTab(initialSubSection));
  }, [initialSubSection]);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        cinemaId: selectedCinemaId,
        page: String(page),
        limit: '20',
      });
      if (channelFilter !== 'all') qs.set('channel', channelFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await ccFetch(`/api/conncloud/tickets?${qs.toString()}&${dateRangeToQuery(selectedDateRange)}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load ticket sales.');
      } else {
        setData(json);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to tickets API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, selectedDateRange, page, channelFilter, search]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleRecordSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.movieTitle.trim() || !form.amount) return;
    const res = await ccFetch('/api/conncloud/tickets', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        ...form,
        amount: Number(form.amount),
        discount: Number(form.discount || 0),
        seatCount: Number(form.seatCount || 1),
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      triggerNotification(`Booking ${json.transaction.bookingRef} recorded.`);
      setForm({ ...form, movieTitle: '', amount: '', discount: '0' });
      setTab('sales');
      loadTickets();
    } else {
      triggerNotification(json.error || 'Failed to record ticket sale.');
    }
  };

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 bg-[#111827] border border-white/5 p-2 rounded-xl">
        {[
          { id: 'sales' as const, label: 'Transaction Ledger', icon: 'fa-receipt' },
          { id: 'channels' as const, label: 'Channel & Payment Mix', icon: 'fa-chart-pie' },
          { id: 'refunds' as const, label: 'Refunds & Complimentary', icon: 'fa-rotate-left' },
          { id: 'record' as const, label: 'Record Sale', icon: 'fa-plus' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 ${
              tab === t.id ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <i className={`fa-solid ${t.icon} text-[11px]`}></i>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded border border-red-500/30 bg-red-500/10 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Gross Ticket Revenue</div>
          <div className="text-xl font-bold text-white mt-1">{formatINR(s?.grossTicketRevenue || 0)}</div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Tickets Sold (POS)</div>
          <div className="text-xl font-bold text-blue-400 mt-1">{(s?.ticketsSold || 0).toLocaleString('en-IN')}</div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Refunds / Cancellations</div>
          <div className="text-xl font-bold text-red-400 mt-1">{formatINR(s?.refundAmount || 0)}</div>
          <div className="text-[10px] text-gray-500">{s?.refundCount || 0} transactions</div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Discounts / Comp Seats</div>
          <div className="text-xl font-bold text-amber-300 mt-1">{formatINR(s?.totalDiscounts || 0)}</div>
          <div className="text-[10px] text-gray-500">{s?.complimentarySeats || 0} complimentary</div>
        </div>
      </div>

      {tab === 'record' && (
        <form onSubmit={handleRecordSale} className="cc-card max-w-2xl space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Record Ticket Transaction</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input required placeholder="Movie Title" value={form.movieTitle} onChange={(e) => setForm({ ...form, movieTitle: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <input placeholder="Screen Name" value={form.screenName} onChange={(e) => setForm({ ...form, screenName: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <input placeholder="Show Time (e.g. 18:30)" value={form.showTime} onChange={(e) => setForm({ ...form, showTime: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <input type="number" min={1} placeholder="Seats" value={form.seatCount} onChange={(e) => setForm({ ...form, seatCount: Number(e.target.value) })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              {['Counter / POS', 'Online Web', 'BookMyShow', 'Paytm', 'Kiosk'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              {['UPI', 'Credit Card', 'Debit Card', 'Cash', 'Wallet'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <input required type="number" min={0} placeholder="Amount (INR)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              {['Confirmed', 'Cancelled', 'Refunded', 'Complimentary'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          <button type="submit" className="cc-btn cc-btn-primary text-xs py-2 px-4">Save Transaction</button>
        </form>
      )}

      {tab === 'channels' && data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="cc-card space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">POS Daily Channel Totals</h3>
            {[
              { label: 'Counter / Box Office', val: data.dailyChannelTotals.counter },
              { label: 'BookMyShow', val: data.dailyChannelTotals.bookMyShow },
              { label: 'Website / App', val: data.dailyChannelTotals.website },
              { label: 'Other Aggregators', val: data.dailyChannelTotals.other },
            ].map((c) => (
              <div key={c.label} className="flex justify-between text-xs border-b border-white/5 pb-2">
                <span className="text-gray-300">{c.label}</span>
                <span className="font-bold text-white">{formatINR(c.val)}</span>
              </div>
            ))}
          </div>
          <div className="cc-card space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Payment Methods (Ledger)</h3>
            {data.paymentBreakdown.length === 0 ? (
              <div className="text-xs text-gray-500">No itemized ledger transactions recorded yet.</div>
            ) : (
              data.paymentBreakdown.map((p) => (
                <div key={p.method} className="flex justify-between text-xs border-b border-white/5 pb-2">
                  <span className="text-gray-300">{p.method} ({p.transactions})</span>
                  <span className="font-bold text-emerald-400">{formatINR(p.revenue)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {(tab === 'sales' || tab === 'refunds') && (
        <div className="cc-card space-y-4">
          <div className="flex flex-col sm:flex-row justify-between gap-3">
            <input
              type="text"
              placeholder="Search booking ref or movie..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="px-3 py-1.5 rounded bg-black/30 border border-white/10 text-xs text-white w-full sm:w-72"
            />
            <select
              value={channelFilter}
              onChange={(e) => { setChannelFilter(e.target.value); setPage(1); }}
              className="px-3 py-1.5 rounded bg-black/30 border border-white/10 text-xs text-white"
            >
              <option value="all">All Channels</option>
              {['Counter / POS', 'Online Web', 'BookMyShow', 'Paytm', 'Kiosk'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-gray-400"><i className="fa-solid fa-spinner fa-spin mr-2"></i>Loading ledger...</div>
          ) : !data?.transactions.length ? (
            <div className="py-10 text-center text-xs text-gray-500">
              No itemized transactions in ledger for this range. Daily POS totals are reflected in the summary cards above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-gray-500 border-b border-white/5">
                    <th className="py-2 pr-3">Booking Ref</th>
                    <th className="py-2 pr-3">Date / Show</th>
                    <th className="py-2 pr-3">Movie</th>
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 pr-3">Seats</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.transactions
                    .filter((tx) => tab !== 'refunds' || tx.status === 'Refunded' || tx.status === 'Cancelled' || tx.status === 'Complimentary')
                    .map((tx) => (
                      <tr key={tx.bookingRef} className="border-b border-white/5 text-gray-200">
                        <td className="py-2 pr-3 font-mono text-amber-300">{tx.bookingRef}</td>
                        <td className="py-2 pr-3">{tx.businessDate} {tx.showTime}</td>
                        <td className="py-2 pr-3 font-semibold text-white">{tx.movieTitle} ({tx.screenName})</td>
                        <td className="py-2 pr-3">{tx.channel} &bull; {tx.paymentMethod}</td>
                        <td className="py-2 pr-3">{tx.seatCount}</td>
                        <td className="py-2 pr-3 text-right font-bold">{formatINR(tx.amount)}</td>
                        <td className="py-2 text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            tx.status === 'Confirmed' ? 'bg-emerald-500/15 text-emerald-300' :
                            tx.status === 'Complimentary' ? 'bg-blue-500/15 text-blue-300' :
                            'bg-red-500/15 text-red-300'
                          }`}>{tx.status}</span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {data && data.pagination.totalPages > 1 && (
            <div className="flex justify-end items-center gap-2 text-xs text-gray-400">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="cc-btn cc-btn-outline py-1 px-2 disabled:opacity-40">Prev</button>
              <span>Page {page} of {data.pagination.totalPages}</span>
              <button disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="cc-btn cc-btn-outline py-1 px-2 disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
