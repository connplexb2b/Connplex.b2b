'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch, dateRangeToQuery, formatINR } from '../../../lib/conncloudClient';

interface AnalyticsViewProps {
  selectedCinemaId: string;
  selectedDateRange: string;
  triggerNotification: (msg: string) => void;
  initialSubTab?: string;
}

export type AnalyticsSubTab =
  | 'revenue'
  | 'admissions'
  | 'occupancy'
  | 'movies'
  | 'fnb'
  | 'staff'
  | 'forecast';

interface AnalyticsPayload {
  cinema: { canonicalId: string; name: string; isAll: boolean };
  dateRange: { fromDate: string; toDate: string };
  summary: {
    totalGrossRevenue: number;
    totalTicketRevenue: number;
    totalFnBRevenue: number;
    totalAdmissions: number;
    occupancyPercent: number;
    atp: number;
    sph: number;
    fnbToBoxRatioPercent: number;
    staffShiftsLogged: number;
    admissionsPerStaffShift: number;
  };
  benchmark: {
    cinemaOccupancy: number;
    circuitAvgOccupancy: number;
    cinemaAtp: number;
    circuitAvgAtp: number;
    cinemaSph: number;
    circuitAvgSph: number;
  };
  channelBreakdown: { channel: string; revenue: number }[];
  dailyTrend: { date: string; grossRevenue: number; ticketRevenue: number; fnbRevenue: number; admissions: number; occupancyPercent: number }[];
  occupancyHeatmap: { day: string; slots: { hour: string; admissions: number; intensity: number }[] }[];
  movies: { title: string; shows: number; ticketsSold: number; ticketRevenue: number; fnbRevenue: number; totalRevenue: number; avgOccupancy: number; atp: number }[];
  forecast7Day: { date: string; day: string; projectedRevenue: number; projectedAdmissions: number }[];
}

export default function AnalyticsView({
  selectedCinemaId,
  selectedDateRange,
  initialSubTab,
}: AnalyticsViewProps) {
  const resolveTab = (t?: string): AnalyticsSubTab => {
    const s = String(t || '').toLowerCase();
    if (s.includes('admit')) return 'admissions';
    if (s.includes('occup') || s.includes('heat')) return 'occupancy';
    if (s.includes('movie')) return 'movies';
    if (s.includes('fnb') || s.includes('sph')) return 'fnb';
    if (s.includes('staff')) return 'staff';
    if (s.includes('forecast')) return 'forecast';
    return 'revenue';
  };

  const [tab, setTab] = useState<AnalyticsSubTab>(() => resolveTab(initialSubTab));
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) setTab(resolveTab(initialSubTab));
  }, [initialSubTab]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ccFetch(
        `/api/conncloud/analytics?cinemaId=${encodeURIComponent(selectedCinemaId)}&${dateRangeToQuery(selectedDateRange)}`
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load analytics.');
      } else {
        setData(json);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to analytics API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, selectedDateRange]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const tabs: { id: AnalyticsSubTab; label: string; icon: string }[] = [
    { id: 'revenue', label: 'Revenue & Channels', icon: 'fa-chart-line' },
    { id: 'admissions', label: 'Admissions', icon: 'fa-users' },
    { id: 'occupancy', label: 'Occupancy Heatmap', icon: 'fa-table-cells' },
    { id: 'movies', label: 'Movies', icon: 'fa-film' },
    { id: 'fnb', label: 'F&B / SPH', icon: 'fa-popcorn' },
    { id: 'staff', label: 'Staff Productivity', icon: 'fa-user-check' },
    { id: 'forecast', label: '7-Day Forecast', icon: 'fa-wand-magic-sparkles' },
  ];

  const s = data?.summary;
  const b = data?.benchmark;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 bg-[#111827] border border-white/5 p-2 rounded-xl">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition-all ${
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

      {/* Circuit Benchmark Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Occupancy vs Circuit Avg</div>
          <div className="text-xl font-bold text-white mt-1">{b?.cinemaOccupancy ?? 0}%</div>
          <div className="text-[11px] text-gray-500 mt-1">
            Anonymized Circuit Avg: <span className="text-amber-300">{b?.circuitAvgOccupancy ?? 0}%</span>
          </div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">ATP vs Circuit Avg</div>
          <div className="text-xl font-bold text-white mt-1">{formatINR(b?.cinemaAtp || 0)}</div>
          <div className="text-[11px] text-gray-500 mt-1">
            Anonymized Circuit Avg: <span className="text-amber-300">{formatINR(b?.circuitAvgAtp || 0)}</span>
          </div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">SPH vs Circuit Avg</div>
          <div className="text-xl font-bold text-white mt-1">{formatINR(b?.cinemaSph || 0)}</div>
          <div className="text-[11px] text-gray-500 mt-1">
            Anonymized Circuit Avg: <span className="text-amber-300">{formatINR(b?.circuitAvgSph || 0)}</span>
          </div>
        </div>
      </div>

      {loading && (
        <div className="cc-card py-12 text-center text-xs text-gray-400">
          <i className="fa-solid fa-spinner fa-spin mr-2"></i>Computing analytics...
        </div>
      )}

      {!loading && data && (tab === 'revenue' || tab === 'admissions' || tab === 'fnb') && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="cc-card lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">
              {tab === 'admissions' ? 'Daily Admissions Trend' : tab === 'fnb' ? 'Daily F&B Revenue' : 'Daily Revenue Breakdown'}
            </h3>
            {data.dailyTrend.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-500">No data in this date range.</div>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-gray-500 border-b border-white/5">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3 text-right">Admissions</th>
                      <th className="py-2 pr-3 text-right">Box Office</th>
                      <th className="py-2 pr-3 text-right">F&amp;B</th>
                      <th className="py-2 text-right">Gross</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.dailyTrend.map((d) => (
                      <tr key={d.date} className="border-b border-white/5 text-gray-200">
                        <td className="py-2 pr-3 font-mono">{d.date}</td>
                        <td className="py-2 pr-3 text-right">{d.admissions.toLocaleString('en-IN')}</td>
                        <td className="py-2 pr-3 text-right">{formatINR(d.ticketRevenue)}</td>
                        <td className="py-2 pr-3 text-right text-amber-300">{formatINR(d.fnbRevenue)}</td>
                        <td className="py-2 text-right font-bold text-emerald-400">{formatINR(d.grossRevenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="cc-card">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">Channel Mix</h3>
            <div className="space-y-3">
              {data.channelBreakdown.map((ch) => {
                const total = data.channelBreakdown.reduce((acc, c) => acc + c.revenue, 0) || 1;
                const pct = Math.round((ch.revenue / total) * 100);
                return (
                  <div key={ch.channel}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-gray-300">{ch.channel}</span>
                      <span className="text-white font-semibold">
                        {formatINR(ch.revenue)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500" style={{ width: `${pct}%` }}></div>
                    </div>
                  </div>
                );
              })}
              <div className="pt-3 border-t border-white/5 text-xs text-gray-400 flex justify-between">
                <span>F&amp;B / Box Ratio</span>
                <span className="text-amber-300 font-bold">{s?.fnbToBoxRatioPercent ?? 0}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {!loading && data && tab === 'occupancy' && (
        <div className="cc-card">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">
            Occupancy Heatmap (Day × Show Slot)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-400">
                  <th className="py-2 pr-3 text-left">Day</th>
                  {(data.occupancyHeatmap[0]?.slots || []).map((slot) => (
                    <th key={slot.hour} className="py-2 px-2 text-center font-mono">
                      {slot.hour}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.occupancyHeatmap.map((row) => (
                  <tr key={row.day}>
                    <td className="py-2 pr-3 font-semibold text-white">{row.day}</td>
                    {row.slots.map((slot) => (
                      <td key={slot.hour} className="p-1">
                        <div
                          className="rounded py-2 text-center text-[11px] font-mono text-white"
                          style={{
                            backgroundColor: `rgba(59, 130, 246, ${Math.max(0.08, slot.intensity / 100)})`,
                          }}
                        >
                          {slot.admissions}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && data && tab === 'movies' && (
        <div className="cc-card">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">
            Movie Performance
          </h3>
          {data.movies.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500">No movie analytics available.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-gray-500 border-b border-white/5">
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3 text-right">Shows</th>
                    <th className="py-2 pr-3 text-right">Admits</th>
                    <th className="py-2 pr-3 text-right">ATP</th>
                    <th className="py-2 pr-3 text-right">Occ %</th>
                    <th className="py-2 text-right">Total Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.movies.map((m) => (
                    <tr key={m.title} className="border-b border-white/5 text-gray-200">
                      <td className="py-2 pr-3 font-semibold text-white">{m.title}</td>
                      <td className="py-2 pr-3 text-right">{m.shows}</td>
                      <td className="py-2 pr-3 text-right">{m.ticketsSold.toLocaleString('en-IN')}</td>
                      <td className="py-2 pr-3 text-right">{formatINR(m.atp)}</td>
                      <td className="py-2 pr-3 text-right">{m.avgOccupancy}%</td>
                      <td className="py-2 text-right font-bold text-emerald-400">{formatINR(m.totalRevenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!loading && data && tab === 'staff' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="cc-card">
            <div className="text-xs text-gray-400">Staff Shifts Logged</div>
            <div className="text-2xl font-bold text-white mt-2">{s?.staffShiftsLogged ?? 0}</div>
          </div>
          <div className="cc-card">
            <div className="text-xs text-gray-400">Total Admissions Handled</div>
            <div className="text-2xl font-bold text-white mt-2">{(s?.totalAdmissions ?? 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="cc-card">
            <div className="text-xs text-gray-400">Admissions per Staff Shift</div>
            <div className="text-2xl font-bold text-emerald-400 mt-2">{s?.admissionsPerStaffShift ?? 0}</div>
          </div>
        </div>
      )}

      {!loading && data && tab === 'forecast' && (
        <div className="cc-card">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">
            7-Day Rolling Revenue Forecast
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {data.forecast7Day.map((f) => (
              <div key={f.date} className="p-3 rounded-lg bg-black/20 border border-white/5 text-center">
                <div className="text-xs font-bold text-amber-300">{f.day}</div>
                <div className="text-[10px] text-gray-500 mb-2">{f.date.slice(5)}</div>
                <div className="text-sm font-bold text-white">{formatINR(f.projectedRevenue)}</div>
                <div className="text-[10px] text-gray-400 mt-1">{f.projectedAdmissions} admits</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
