'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch } from '../../../lib/conncloudClient';

interface OperationsViewProps {
  selectedCinemaId: string;
  selectedDateRange: string;
  triggerNotification: (msg: string) => void;
  initialSubSection?: string;
}

export type OperationsSubSection = 'screens' | 'maintenance';

interface ScreenRow {
  screenNumber: number;
  screenName: string;
  seatCapacity: number;
  projectorModel: string;
  audioSystem: string;
  status: string;
  lampHours: number;
  lampTempC: number;
  hvacTempC: number;
  upsLoadPercent: number;
  firePanelStatus: string;
  lastHeartbeatAt?: string;
}

interface MaintenanceRow {
  ticketId: string;
  equipmentId: string;
  equipmentType: string;
  title: string;
  priority: string;
  vendorAssigned?: string;
  status: string;
  reportedBy: string;
  createdAt?: string;
}

interface OperationsPayload {
  summary: {
    totalScreens: number;
    liveScreens: number;
    offlineScreens: number;
    maintenanceScreens: number;
    openTickets: number;
    criticalTickets: number;
    avgHvacTempC: number | null;
  };
  screens: ScreenRow[];
  maintenanceTickets: MaintenanceRow[];
}

export default function OperationsView({
  selectedCinemaId,
  triggerNotification,
  initialSubSection,
}: OperationsViewProps) {
  const resolveTab = (sec?: string): OperationsSubSection =>
    String(sec || '').toLowerCase().includes('maint') || String(sec || '').toLowerCase().includes('ticket')
      ? 'maintenance'
      : 'screens';

  const [tab, setTab] = useState<OperationsSubSection>(() => resolveTab(initialSubSection));
  const [data, setData] = useState<OperationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [screenForm, setScreenForm] = useState({
    screenNumber: '1',
    screenName: 'Screen 1',
    seatCapacity: '40',
    projectorModel: 'Christie 4K Laser',
    audioSystem: 'Dolby Atmos',
    status: 'Screening Live',
    lampTempC: '34',
    hvacTempC: '22',
  });
  const [mntForm, setMntForm] = useState({
    equipmentId: 'SCR-1-PROJ',
    equipmentType: 'Projector',
    title: '',
    priority: 'Medium',
    vendorAssigned: '',
  });

  useEffect(() => {
    if (initialSubSection) setTab(resolveTab(initialSubSection));
  }, [initialSubSection]);

  const loadOps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ccFetch(`/api/conncloud/operations?cinemaId=${encodeURIComponent(selectedCinemaId)}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load operations telemetry.');
      } else {
        setData(json);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to operations API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId]);

  useEffect(() => {
    loadOps();
  }, [loadOps]);

  const handleSaveScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await ccFetch('/api/conncloud/operations', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        action: 'upsert_screen',
        ...screenForm,
        screenNumber: Number(screenForm.screenNumber),
        seatCapacity: Number(screenForm.seatCapacity),
        lampTempC: Number(screenForm.lampTempC),
        hvacTempC: Number(screenForm.hvacTempC),
      }),
    });
    if (res.ok) {
      triggerNotification(`Saved telemetry for ${screenForm.screenName}.`);
      loadOps();
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mntForm.title.trim()) return;
    const res = await ccFetch('/api/conncloud/operations', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        ...mntForm,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      triggerNotification(`Maintenance ticket ${json.ticket.ticketId} created.`);
      setMntForm({ ...mntForm, title: '', vendorAssigned: '' });
      loadOps();
    } else {
      triggerNotification(json.error || 'Failed to create ticket.');
    }
  };

  const handleUpdateTicket = async (ticketId: string, status: string) => {
    const res = await ccFetch('/api/conncloud/operations', {
      method: 'PUT',
      body: JSON.stringify({ cinemaId: selectedCinemaId, ticketId, status }),
    });
    if (res.ok) {
      triggerNotification(`Ticket ${ticketId} → ${status}.`);
      loadOps();
    }
  };

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 bg-[#111827] border border-white/5 p-2 rounded-xl w-fit">
        <button onClick={() => setTab('screens')} className={`px-3 py-1.5 rounded text-xs font-semibold ${tab === 'screens' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}>
          <i className="fa-solid fa-film mr-1.5"></i>Live Screens &amp; Telemetry
        </button>
        <button onClick={() => setTab('maintenance')} className={`px-3 py-1.5 rounded text-xs font-semibold ${tab === 'maintenance' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}>
          <i className="fa-solid fa-wrench mr-1.5"></i>Maintenance Tickets ({s?.openTickets || 0})
        </button>
      </div>

      {error && (
        <div className="p-4 rounded border border-red-500/30 bg-red-500/10 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Screens Live</div><div className="text-xl font-bold text-emerald-400 mt-1">{s?.liveScreens || 0} / {s?.totalScreens || 0}</div></div>
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Offline Screens</div><div className={`text-xl font-bold mt-1 ${(s?.offlineScreens || 0) > 0 ? 'text-red-400' : 'text-white'}`}>{s?.offlineScreens || 0}</div></div>
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Open Work Orders</div><div className="text-xl font-bold text-amber-300 mt-1">{s?.openTickets || 0}</div><div className="text-[10px] text-red-300">{s?.criticalTickets || 0} critical</div></div>
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Avg HVAC Temp</div><div className="text-xl font-bold text-cyan-400 mt-1">{s?.avgHvacTempC ?? '—'}{s?.avgHvacTempC !== null && s?.avgHvacTempC !== undefined ? '°C' : ''}</div></div>
      </div>

      {loading ? (
        <div className="cc-card py-10 text-center text-xs text-gray-400"><i className="fa-solid fa-spinner fa-spin mr-2"></i>Loading operations...</div>
      ) : tab === 'screens' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleSaveScreen} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Register / Update Screen</h3>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={1} placeholder="Screen #" value={screenForm.screenNumber} onChange={(e) => setScreenForm({ ...screenForm, screenNumber: e.target.value, screenName: `Screen ${e.target.value}` })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <input type="number" min={1} placeholder="Seats" value={screenForm.seatCapacity} onChange={(e) => setScreenForm({ ...screenForm, seatCapacity: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            </div>
            <input placeholder="Projector Model" value={screenForm.projectorModel} onChange={(e) => setScreenForm({ ...screenForm, projectorModel: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <input placeholder="Audio System" value={screenForm.audioSystem} onChange={(e) => setScreenForm({ ...screenForm, audioSystem: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <select value={screenForm.status} onChange={(e) => setScreenForm({ ...screenForm, status: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              {['Screening Live', 'Idle', 'Maintenance Required', 'Offline'].map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" placeholder="Lamp °C" value={screenForm.lampTempC} onChange={(e) => setScreenForm({ ...screenForm, lampTempC: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <input type="number" placeholder="HVAC °C" value={screenForm.hvacTempC} onChange={(e) => setScreenForm({ ...screenForm, hvacTempC: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            </div>
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">Save Screen Telemetry</button>
            <p className="text-[10px] text-gray-500">TMS edge webhook: <code className="text-amber-300">POST /api/conncloud/operations/telemetry/ingest</code></p>
          </form>

          <div className="cc-card lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 h-fit">
            {!data?.screens.length ? (
              <div className="col-span-2 py-10 text-center text-xs text-gray-500">No screens registered yet. Add one or push TMS telemetry.</div>
            ) : (
              data.screens.map((scr) => (
                <div key={scr.screenNumber} className="p-4 rounded-lg bg-black/25 border border-white/10 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white text-sm">{scr.screenName}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      scr.status === 'Screening Live' ? 'bg-emerald-500/20 text-emerald-300' :
                      scr.status === 'Offline' ? 'bg-red-500/20 text-red-300' :
                      scr.status === 'Maintenance Required' ? 'bg-amber-500/20 text-amber-300' :
                      'bg-white/10 text-gray-300'
                    }`}>{scr.status}</span>
                  </div>
                  <div className="text-gray-400">{scr.projectorModel} &bull; {scr.audioSystem}</div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-center">
                    <div><div className="text-[10px] text-gray-500">Lamp Temp</div><div className={scr.lampTempC > 40 ? 'text-red-400 font-bold' : 'text-white'}>{scr.lampTempC}°C</div></div>
                    <div><div className="text-[10px] text-gray-500">HVAC</div><div className="text-cyan-300">{scr.hvacTempC}°C</div></div>
                    <div><div className="text-[10px] text-gray-500">Fire Panel</div><div className={scr.firePanelStatus === 'Alert' ? 'text-red-400 font-bold' : 'text-emerald-400'}>{scr.firePanelStatus}</div></div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateTicket} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">New Maintenance Ticket</h3>
            <input required placeholder="Issue Summary" value={mntForm.title} onChange={(e) => setMntForm({ ...mntForm, title: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Equipment ID" value={mntForm.equipmentId} onChange={(e) => setMntForm({ ...mntForm, equipmentId: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <select value={mntForm.equipmentType} onChange={(e) => setMntForm({ ...mntForm, equipmentType: e.target.value })} className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
                {['Projector', 'Audio', 'HVAC', 'UPS / Power', 'Seating', 'Fire Safety', 'Other'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={mntForm.priority} onChange={(e) => setMntForm({ ...mntForm, priority: e.target.value })} className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
                {['Low', 'Medium', 'High', 'Critical'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input placeholder="Vendor Assigned" value={mntForm.vendorAssigned} onChange={(e) => setMntForm({ ...mntForm, vendorAssigned: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            </div>
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">Create Work Order</button>
          </form>

          <div className="cc-card lg:col-span-2 space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Work Orders Queue</h3>
            {!data?.maintenanceTickets.length ? (
              <div className="py-10 text-center text-xs text-gray-500">No maintenance work orders found.</div>
            ) : (
              data.maintenanceTickets.map((t) => (
                <div key={t.ticketId} className="p-3 rounded bg-black/20 border border-white/5 flex flex-col sm:flex-row justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono text-[10px] text-amber-300 mr-2">{t.ticketId}</span>
                    <span className="font-bold text-white">{t.title}</span>
                    <div className="text-[10px] text-gray-400 mt-1">{t.equipmentType} ({t.equipmentId}) &bull; {t.vendorAssigned || 'Unassigned'}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      t.priority === 'Critical' ? 'bg-red-500/20 text-red-300' :
                      t.priority === 'High' ? 'bg-amber-500/20 text-amber-300' :
                      'bg-white/10 text-gray-300'
                    }`}>{t.priority}</span>
                    <select value={t.status} onChange={(e) => handleUpdateTicket(t.ticketId, e.target.value)} className="bg-black/40 border border-white/10 rounded px-2 py-1 text-[10px] text-white">
                      {['Open', 'Vendor Dispatched', 'In Progress', 'Repaired', 'Closed'].map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
