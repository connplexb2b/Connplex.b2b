'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch } from '../../../lib/conncloudClient';

interface SupportViewProps {
  selectedCinemaId?: string;
  triggerNotification?: (msg: string) => void;
  initialSubTab?: string;
}

export type SupportStatus = 'New' | 'Assigned' | 'In Progress' | 'Waiting' | 'Resolved' | 'Closed';

interface TicketItem {
  ticketId: string;
  cinemaId: string;
  subject: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  date: string;
  status: SupportStatus;
  assignee: string;
  slaHours: number;
  elapsedHours: number;
  description: string;
  comments: { author: string; role?: string; time: string; text: string }[];
}

interface EmergencyContact {
  role: string;
  name: string;
  phone: string;
  sla: string;
}

export default function SupportView({
  selectedCinemaId = 'all',
  triggerNotification,
  initialSubTab,
}: SupportViewProps) {
  const resolveTab = (tab?: string): 'tickets' | 'emergency' =>
    String(tab || '').toLowerCase().includes('emerg') ? 'emergency' : 'tickets';

  const [subTab, setSubTab] = useState<'tickets' | 'emergency'>(() => resolveTab(initialSubTab));
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newForm, setNewForm] = useState({
    subject: '',
    category: 'Technical',
    priority: 'Medium' as TicketItem['priority'],
    description: '',
  });
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    if (initialSubTab) setSubTab(resolveTab(initialSubTab));
  }, [initialSubTab]);

  const loadSupport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ccFetch(`/api/conncloud/support?cinemaId=${encodeURIComponent(selectedCinemaId)}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load support tickets.');
      } else {
        setTickets(json.tickets || []);
        setEmergencyContacts(json.emergencyContacts || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to support API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId]);

  useEffect(() => {
    loadSupport();
  }, [loadSupport]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.subject.trim()) return;
    const res = await ccFetch('/api/conncloud/support', {
      method: 'POST',
      body: JSON.stringify({ cinemaId: selectedCinemaId, ...newForm }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      triggerNotification?.(`Support ticket ${json.ticket.ticketId} created.`);
      setNewForm({ subject: '', category: 'Technical', priority: 'Medium', description: '' });
      loadSupport();
    } else {
      triggerNotification?.(json.error || 'Failed to create ticket.');
    }
  };

  const handleAddComment = async (ticketId: string) => {
    if (!commentText.trim()) return;
    const res = await ccFetch('/api/conncloud/support', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId,
        action: 'add_comment',
        ticketId,
        text: commentText,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setCommentText('');
      triggerNotification?.('Reply posted.');
      loadSupport();
    }
  };

  const handleStatusChange = async (ticketId: string, status: SupportStatus) => {
    const res = await ccFetch('/api/conncloud/support', {
      method: 'PUT',
      body: JSON.stringify({ cinemaId: selectedCinemaId, ticketId, status }),
    });
    if (res.ok) {
      triggerNotification?.(`Ticket ${ticketId} marked ${status}.`);
      loadSupport();
    }
  };

  const activeTicket = tickets.find((t) => t.ticketId === selectedTicketId) || null;

  return (
    <div className="space-y-6">
      <div className="flex gap-2 bg-[#111827] border border-white/5 p-2 rounded-xl w-fit">
        <button
          onClick={() => setSubTab('tickets')}
          className={`px-3 py-1.5 rounded text-xs font-semibold ${subTab === 'tickets' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
        >
          <i className="fa-solid fa-ticket mr-1.5"></i>Support Tickets ({tickets.length})
        </button>
        <button
          onClick={() => setSubTab('emergency')}
          className={`px-3 py-1.5 rounded text-xs font-semibold ${subTab === 'emergency' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white'}`}
        >
          <i className="fa-solid fa-phone-volume mr-1.5"></i>Emergency Escalation
        </button>
      </div>

      {error && (
        <div className="p-4 rounded border border-red-500/30 bg-red-500/10 text-xs text-red-300">
          {error}
        </div>
      )}

      {subTab === 'emergency' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {emergencyContacts.map((c) => (
            <div key={c.role} className="cc-card border-red-500/20">
              <div className="text-xs text-red-400 font-bold uppercase">{c.role}</div>
              <div className="text-base font-bold text-white mt-1">{c.name}</div>
              <div className="text-lg font-mono text-amber-300 mt-2">{c.phone}</div>
              <div className="text-[11px] text-gray-500 mt-1">Target SLA: {c.sla}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Raise New Ticket */}
          <form onSubmit={handleCreate} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
              Raise Support Ticket
            </h3>
            <input
              type="text"
              required
              placeholder="Subject"
              value={newForm.subject}
              onChange={(e) => setNewForm((f) => ({ ...f, subject: e.target.value }))}
              className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newForm.category}
                onChange={(e) => setNewForm((f) => ({ ...f, category: e.target.value }))}
                className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white"
              >
                {['Technical', 'POS / Billing', 'Concessions', 'Facility / Maintenance', 'Dispute', 'General'].map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <select
                value={newForm.priority}
                onChange={(e) => setNewForm((f) => ({ ...f, priority: e.target.value as TicketItem['priority'] }))}
                className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white"
              >
                {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Describe the issue..."
              value={newForm.description}
              onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white"
            />
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">
              Submit Ticket
            </button>
          </form>

          {/* Ticket List + Thread */}
          <div className="cc-card lg:col-span-2 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
              Ticket Queue
            </h3>
            {loading ? (
              <div className="py-10 text-center text-xs text-gray-400">
                <i className="fa-solid fa-spinner fa-spin mr-2"></i>Loading tickets...
              </div>
            ) : tickets.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-500">
                No support tickets yet. Use the form to create one.
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div
                    key={t.ticketId}
                    onClick={() => setSelectedTicketId(selectedTicketId === t.ticketId ? null : t.ticketId)}
                    className={`p-3 rounded border cursor-pointer text-xs transition-colors ${
                      selectedTicketId === t.ticketId
                        ? 'bg-blue-600/10 border-blue-500/40'
                        : 'bg-black/20 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="font-mono text-[10px] text-amber-300 mr-2">{t.ticketId}</span>
                        <span className="font-bold text-white">{t.subject}</span>
                        <div className="text-[10px] text-gray-400 mt-1">
                          {t.category} &bull; {t.cinemaId} &bull; SLA {t.elapsedHours}h / {t.slaHours}h
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          t.priority === 'Critical' ? 'bg-red-500/20 text-red-300' :
                          t.priority === 'High' ? 'bg-amber-500/20 text-amber-300' :
                          'bg-white/10 text-gray-300'
                        }`}>
                          {t.priority}
                        </span>
                        <select
                          value={t.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleStatusChange(t.ticketId, e.target.value as SupportStatus)}
                          className="bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-white"
                        >
                          {['New', 'Assigned', 'In Progress', 'Waiting', 'Resolved', 'Closed'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {activeTicket?.ticketId === t.ticketId && (
                      <div className="mt-3 pt-3 border-t border-white/10 space-y-2" onClick={(e) => e.stopPropagation()}>
                        {t.description && <p className="text-gray-300">{t.description}</p>}
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {t.comments.map((c, idx) => (
                            <div key={idx} className="p-2 rounded bg-black/30 text-[11px]">
                              <div className="flex justify-between text-[10px] text-gray-400">
                                <span className="font-semibold text-blue-300">{c.author}</span>
                                <span>{c.time}</span>
                              </div>
                              <p className="text-gray-200 mt-0.5">{c.text}</p>
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="Write a reply..."
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded bg-black/30 border border-white/10 text-xs text-white"
                          />
                          <button
                            onClick={() => handleAddComment(t.ticketId)}
                            className="cc-btn cc-btn-primary text-xs py-1 px-3"
                          >
                            Send
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
