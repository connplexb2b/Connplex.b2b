'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch } from '../../../lib/conncloudClient';

interface NotificationsViewProps {
  selectedCinemaId?: string;
  onNavigate: (route: string) => void;
  triggerNotification: (msg: string) => void;
}

interface NotificationItem {
  notificationId: string;
  cinemaId: string;
  type: 'Critical' | 'Warning' | 'Info' | 'Success';
  category: string;
  message: string;
  severity: number;
  actionRoute?: string;
  read: boolean;
  createdAt?: string;
}

export default function NotificationsView({
  selectedCinemaId = 'all',
  onNavigate,
  triggerNotification,
}: NotificationsViewProps) {
  const [filterSeverity, setFilterSeverity] = useState<'All' | 'Critical' | 'Warning' | 'Info' | 'Success'>('All');
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ cinemaId: selectedCinemaId });
      if (filterSeverity !== 'All') qs.set('type', filterSeverity);
      const res = await ccFetch(`/api/conncloud/notifications?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to load notifications');
        setNotifs([]);
      } else {
        setNotifs(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to notifications API');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, filterSeverity]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    try {
      const res = await ccFetch('/api/conncloud/notifications', {
        method: 'PUT',
        body: JSON.stringify({ cinemaId: selectedCinemaId, markAllRead: true }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnreadCount(0);
        triggerNotification('All notifications marked as read.');
      } else {
        triggerNotification(data.error || 'Could not update notifications.');
      }
    } catch {
      triggerNotification('Failed to mark notifications as read.');
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.read) {
      try {
        await ccFetch('/api/conncloud/notifications', {
          method: 'PUT',
          body: JSON.stringify({ cinemaId: selectedCinemaId, notificationId: item.notificationId }),
        });
        setNotifs((prev) =>
          prev.map((n) => (n.notificationId === item.notificationId ? { ...n, read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {}
    }
    onNavigate(item.actionRoute || '/conncloud/dashboard');
  };

  const formatTime = (iso?: string) => {
    if (!iso) return 'Just now';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  };

  return (
    <div className="cc-card">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
              Notifications &amp; Incident Alerts
            </h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Live MongoDB alert feed across hardware, operations, concessions, and support
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex bg-black/30 p-1 rounded-lg border border-white/5 text-xs">
            {(['All', 'Critical', 'Warning', 'Info', 'Success'] as const).map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSeverity(sev)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                  filterSeverity === sev ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
          <button
            onClick={loadNotifications}
            className="cc-btn cc-btn-outline py-1 px-2.5 text-[11px]"
          >
            <i className="fa-solid fa-rotate-right"></i>
          </button>
          <button
            onClick={handleMarkAllRead}
            className="text-xs text-blue-400 hover:underline disabled:opacity-40"
            disabled={unreadCount === 0}
          >
            Mark all as read
          </button>
        </div>
      </div>

      {loading && (
        <div className="py-12 text-center text-xs text-gray-400">
          <i className="fa-solid fa-spinner fa-spin mr-2"></i>Loading notifications...
        </div>
      )}

      {!loading && error && (
        <div className="p-4 rounded border border-red-500/30 bg-red-500/10 text-xs text-red-300">
          {error}
        </div>
      )}

      {!loading && !error && notifs.length === 0 && (
        <div className="py-12 text-center text-xs text-gray-500 border border-dashed border-white/10 rounded-lg">
          <i className="fa-regular fa-bell-slash text-2xl mb-2 block text-gray-600"></i>
          No notifications found for this filter. Alerts are generated automatically by telemetry, low stock, and support escalations.
        </div>
      )}

      {!loading && !error && notifs.length > 0 && (
        <div className="space-y-3.5">
          {notifs.map((n) => (
            <div
              key={n.notificationId}
              onClick={() => handleItemClick(n)}
              className={`p-4 rounded border text-xs cursor-pointer flex gap-3 transition-colors ${
                n.read
                  ? 'bg-black/10 border-white/5 opacity-75'
                  : 'bg-[#111827] border-white/10 hover:border-blue-500/30'
              }`}
            >
              <i
                className={`fa-solid mt-0.5 text-base ${
                  n.type === 'Critical'
                    ? 'text-red-500 fa-triangle-exclamation'
                    : n.type === 'Warning'
                    ? 'text-amber-500 fa-circle-exclamation'
                    : n.type === 'Success'
                    ? 'text-emerald-400 fa-circle-check'
                    : 'text-blue-500 fa-info-circle'
                }`}
              ></i>
              <div className="flex-1">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <span className="font-bold text-white text-sm block leading-snug">{n.message}</span>
                    <span className="text-[10px] text-gray-400 uppercase font-mono mt-0.5 block">
                      {n.category} &bull; {n.cinemaId}
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-500 whitespace-nowrap ml-4">
                    {formatTime(n.createdAt)}
                  </span>
                </div>
                <div className="text-[10px] text-gray-400 mt-2 flex items-center justify-between">
                  <span
                    className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                      n.type === 'Critical'
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                        : n.type === 'Warning'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : n.type === 'Success'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    }`}
                  >
                    Severity: {n.type}
                  </span>
                  <span className="text-blue-400 text-[11px] underline">View Details &rarr;</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
