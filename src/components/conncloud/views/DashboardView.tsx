'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch, dateRangeToQuery, formatINR } from '../../../lib/conncloudClient';
import AhilyanagarApiIntegration from '../AhilyanagarApiIntegration';
import AhilyanagarFranchiseDashboard from '../AhilyanagarFranchiseDashboard';

interface DashboardViewProps {
  selectedCinemaId: string;
  selectedDateRange: string;
  onNavigate: (route: string) => void;
  triggerNotification: (msg: string) => void;
}

interface DashboardPayload {
  cinema: { canonicalId: string; name: string; isAll: boolean; cinemaCount: number };
  dateRange: { fromDate: string; toDate: string };
  syncStatus: { lastSyncedAt: string | null; status: string; recordsProcessed: number };
  kpis: {
    totalGrossRevenue: number;
    todayRevenue: number;
    weeklyRevenue: number;
    ticketRevenue: number;
    fnbRevenue: number;
    totalAdmissions: number;
    totalShows: number;
    occupancyPercent: number;
    atp: number;
    sph: number;
    onlineRevenue: number;
    counterRevenue: number;
    onlineSharePercent: number;
    counterSharePercent: number;
    staffOnDutyToday: number;
    totalScreensTracked: number;
    activeScreens: number;
    offlineScreens: number;
  };
  dailySeries: { date: string; totalGross: number; ticketRevenue: number; fnbRevenue: number; admissions: number }[];
  topMovies: { title: string; shows: number; ticketsSold: number; totalRevenue: number; avgOccupancy: number }[];
  screens: { screenNumber: number; screenName: string; status: string; hvacTempC: number; lampTempC: number }[];
  alerts: { notificationId: string; type: string; category: string; message: string; actionRoute?: string }[];
}

export default function DashboardView({
  selectedCinemaId,
  selectedDateRange,
  onNavigate,
  triggerNotification,
}: DashboardViewProps) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAhilyanagarSync, setShowAhilyanagarSync] = useState(false);

  const isAhilyanagar =
    selectedCinemaId === 'c5' ||
    selectedCinemaId.toLowerCase() === 'cn01' ||
    selectedCinemaId.toUpperCase() === 'FR-CL16';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const url = `/api/conncloud/dashboard?cinemaId=${encodeURIComponent(selectedCinemaId)}&${dateRangeToQuery(selectedDateRange)}`;
      const res = await ccFetch(url);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load dashboard metrics.');
      } else {
        setData(json);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to dashboard API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, selectedDateRange]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const k = data?.kpis;
  const maxDaily = Math.max(1, ...(data?.dailySeries || []).map((d) => d.totalGross));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="cc-card flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <h2 className="text-lg font-bold text-white">
              {data?.cinema.name || 'ConnCloud Executive Dashboard'}
            </h2>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {data?.dateRange ? `${data.dateRange.fromDate} → ${data.dateRange.toDate}` : selectedDateRange}
            {' • '}
            Last sync:{' '}
            {data?.syncStatus.lastSyncedAt
              ? new Date(data.syncStatus.lastSyncedAt).toLocaleString('en-IN')
              : data?.syncStatus.status || 'Pending'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isAhilyanagar && (
            <button
              onClick={() => setShowAhilyanagarSync((v) => !v)}
              className="cc-btn cc-btn-outline text-xs py-1.5"
            >
              <i className="fa-solid fa-plug text-amber-400"></i>
              <span>{showAhilyanagarSync ? 'Hide POS Sync' : 'Live POS Sync'}</span>
            </button>
          )}
          <button
            onClick={loadDashboard}
            className="cc-btn cc-btn-outline text-xs py-1.5"
          >
            <i className={`fa-solid fa-rotate-right ${loading ? 'fa-spin' : ''}`}></i>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Gross Revenue', value: k ? formatINR(k.totalGrossRevenue) : '—', sub: `Today: ${formatINR(k?.todayRevenue || 0)}`, icon: 'fa-indian-rupee-sign', color: 'text-emerald-400' },
          { label: 'Box Office Revenue', value: k ? formatINR(k.ticketRevenue) : '—', sub: `ATP: ${formatINR(k?.atp || 0)}`, icon: 'fa-ticket', color: 'text-blue-400' },
          { label: 'F&B Revenue', value: k ? formatINR(k.fnbRevenue) : '—', sub: `SPH: ${formatINR(k?.sph || 0)}`, icon: 'fa-popcorn', color: 'text-amber-400' },
          { label: 'Total Admissions', value: k ? k.totalAdmissions.toLocaleString('en-IN') : '—', sub: `Occupancy: ${k?.occupancyPercent ?? 0}%`, icon: 'fa-users', color: 'text-purple-400' },
          { label: 'Online Share', value: k ? `${k.onlineSharePercent}%` : '—', sub: formatINR(k?.onlineRevenue || 0), icon: 'fa-globe', color: 'text-cyan-400' },
          { label: 'Counter Share', value: k ? `${k.counterSharePercent}%` : '—', sub: formatINR(k?.counterRevenue || 0), icon: 'fa-cash-register', color: 'text-orange-400' },
          { label: 'Live Screens', value: k ? `${k.activeScreens}/${k.totalScreensTracked}` : '—', sub: `${k?.offlineScreens || 0} offline`, icon: 'fa-film', color: k?.offlineScreens ? 'text-red-400' : 'text-emerald-400' },
          { label: 'Staff On Duty Today', value: k ? String(k.staffOnDutyToday) : '—', sub: `${k?.totalShows || 0} shows in range`, icon: 'fa-user-check', color: 'text-sky-400' },
        ].map((card) => (
          <div key={card.label} className="cc-card">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[11px] text-gray-400 uppercase tracking-wide">{card.label}</span>
              <i className={`fa-solid ${card.icon} ${card.color}`}></i>
            </div>
            <div className="text-xl font-bold text-white">{loading ? '...' : card.value}</div>
            <div className="text-[11px] text-gray-500 mt-1">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="cc-card flex flex-wrap gap-2 items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Quick Actions</span>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'Analytics', icon: 'fa-chart-line', route: '/conncloud/analytics' },
            { label: 'Ticket Sales', icon: 'fa-ticket', route: '/conncloud/ticket-sales' },
            { label: 'F&B Inventory', icon: 'fa-utensils', route: '/conncloud/fnb/inventory' },
            { label: 'Manage Staff', icon: 'fa-users', route: '/conncloud/staff' },
            { label: 'Live Operations', icon: 'fa-sliders', route: '/conncloud/operations/screens' },
            { label: 'Support Desk', icon: 'fa-headset', route: '/conncloud/support' },
          ].map((qa) => (
            <button
              key={qa.route}
              onClick={() => onNavigate(qa.route)}
              className="cc-btn cc-btn-outline text-xs py-1.5"
            >
              <i className={`fa-solid ${qa.icon} text-blue-400`}></i>
              <span>{qa.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Daily Trend + Top Movies */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="cc-card lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
              Daily Revenue Trend
            </h3>
            <span className="text-[11px] text-gray-500">
              7-day total: {formatINR(k?.weeklyRevenue || 0)}
            </span>
          </div>
          {!data?.dailySeries?.length ? (
            <div className="py-12 text-center text-xs text-gray-500">
              No revenue records synced for this date range yet.
            </div>
          ) : (
            <div className="flex items-end gap-1.5 h-44 pt-4 overflow-x-auto">
              {data.dailySeries.slice(-20).map((d) => {
                const h = Math.max(4, Math.round((d.totalGross / maxDaily) * 100));
                return (
                  <div key={d.date} className="flex-1 min-w-[20px] flex flex-col items-center gap-1 group">
                    <div
                      title={`${d.date}: ${formatINR(d.totalGross)} (${d.admissions} admits)`}
                      className="w-full rounded-t bg-gradient-to-t from-blue-600 to-amber-400/90 transition-all group-hover:opacity-80"
                      style={{ height: `${h}%` }}
                    ></div>
                    <span className="text-[9px] text-gray-500 -rotate-45 origin-top-left mt-1">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="cc-card">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Active Alerts</h3>
            <button
              onClick={() => onNavigate('/conncloud/notifications')}
              className="text-[11px] text-blue-400 hover:underline"
            >
              View All
            </button>
          </div>
          {!data?.alerts?.length ? (
            <div className="py-8 text-center text-xs text-gray-500">
              <i className="fa-solid fa-circle-check text-emerald-400 text-lg mb-2 block"></i>
              No unread alerts.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.alerts.map((a) => (
                <div
                  key={a.notificationId}
                  onClick={() => onNavigate(a.actionRoute || '/conncloud/notifications')}
                  className="p-2.5 rounded border border-white/5 bg-black/20 hover:border-blue-500/30 cursor-pointer text-xs"
                >
                  <div className="flex justify-between text-[10px] mb-1">
                    <span
                      className={`font-bold ${
                        a.type === 'Critical'
                          ? 'text-red-400'
                          : a.type === 'Warning'
                          ? 'text-amber-400'
                          : 'text-blue-400'
                      }`}
                    >
                      {a.type}
                    </span>
                    <span className="text-gray-500">{a.category}</span>
                  </div>
                  <p className="text-gray-200 line-clamp-2">{a.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Movies */}
      <div className="cc-card">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">
          Top Performing Movies
        </h3>
        {!data?.topMovies?.length ? (
          <div className="py-8 text-center text-xs text-gray-500">
            No movie-level revenue synced for this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-gray-500 border-b border-white/5">
                  <th className="py-2 pr-4">Movie</th>
                  <th className="py-2 pr-4 text-right">Shows</th>
                  <th className="py-2 pr-4 text-right">Admissions</th>
                  <th className="py-2 pr-4 text-right">Avg Occupancy</th>
                  <th className="py-2 text-right">Total Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.topMovies.map((m) => (
                  <tr key={m.title} className="border-b border-white/5 text-gray-200">
                    <td className="py-2.5 pr-4 font-semibold text-white">{m.title}</td>
                    <td className="py-2.5 pr-4 text-right">{m.shows}</td>
                    <td className="py-2.5 pr-4 text-right">{m.ticketsSold.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 pr-4 text-right">{m.avgOccupancy}%</td>
                    <td className="py-2.5 text-right font-bold text-emerald-400">
                      {formatINR(m.totalRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Optional Ahilyanagar Live POS Panel */}
      {isAhilyanagar && showAhilyanagarSync && (
        <AhilyanagarApiIntegration />
      )}
      {isAhilyanagar && (
        <AhilyanagarFranchiseDashboard
          cinemaId="Ahilyanagar"
          onNotification={triggerNotification}
          defaultExpanded={false}
        />
      )}
    </div>
  );
}
