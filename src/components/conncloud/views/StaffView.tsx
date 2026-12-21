'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch, dateRangeToQuery } from '../../../lib/conncloudClient';

interface StaffViewProps {
  selectedCinemaId: string;
  selectedDateRange: string;
  triggerNotification: (msg: string) => void;
  initialSubSection?: string;
}

export type StaffSubSection = 'directory' | 'attendance' | 'roster';

interface EmployeeRow {
  employeeId: string;
  name: string;
  designation: string;
  phone?: string;
  email?: string;
  shiftTiming: string;
  status: string;
}

interface AttendanceRow {
  employeeId: string;
  employeeName: string;
  date: string;
  inTime?: string;
  outTime?: string;
  status: string;
  source: string;
}

interface RosterRow {
  rosterId: string;
  employeeId: string;
  employeeName: string;
  date: string;
  shiftLabel: string;
  shiftStart: string;
  shiftEnd: string;
  station: string;
}

interface StaffPayload {
  summary: {
    totalStaff: number;
    activeStaff: number;
    presentToday: number;
    onLeave: number;
    attendanceRatePercent: number;
  };
  employees: EmployeeRow[];
  attendance: AttendanceRow[];
  roster: RosterRow[];
}

export default function StaffView({
  selectedCinemaId,
  selectedDateRange,
  triggerNotification,
  initialSubSection,
}: StaffViewProps) {
  const resolveTab = (sec?: string): StaffSubSection => {
    const s = String(sec || '').toLowerCase();
    if (s.includes('attend')) return 'attendance';
    if (s.includes('shift') || s.includes('roster')) return 'roster';
    return 'directory';
  };

  const [tab, setTab] = useState<StaffSubSection>(() => resolveTab(initialSubSection));
  const [data, setData] = useState<StaffPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [empForm, setEmpForm] = useState({
    name: '',
    designation: 'Box Office Cashier',
    phone: '',
    shiftTiming: '09:00 - 18:00',
  });
  const [rosterForm, setRosterForm] = useState({
    employeeId: '',
    date: new Date().toISOString().split('T')[0],
    shiftLabel: 'Morning',
    shiftStart: '09:00',
    shiftEnd: '18:00',
    station: 'Box Office',
  });

  useEffect(() => {
    if (initialSubSection) setTab(resolveTab(initialSubSection));
  }, [initialSubSection]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ccFetch(
        `/api/conncloud/staff?cinemaId=${encodeURIComponent(selectedCinemaId)}&${dateRangeToQuery(selectedDateRange)}`
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load staff data.');
      } else {
        setData(json);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to staff API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, selectedDateRange]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await ccFetch('/api/conncloud/staff', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        action: 'create_employee',
        ...empForm,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      triggerNotification(`Added ${json.employee.name} (${json.employee.employeeId}).`);
      setEmpForm({ ...empForm, name: '', phone: '' });
      loadStaff();
    } else {
      triggerNotification(json.error || 'Failed to add employee.');
    }
  };

  const handleMarkAttendance = async (employeeId: string, employeeName: string, status: string) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const res = await ccFetch('/api/conncloud/staff', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        action: 'mark_attendance',
        employeeId,
        employeeName,
        status,
        inTime: status === 'Present' || status === 'Late' ? nowTime : '',
      }),
    });
    if (res.ok) {
      triggerNotification(`Marked ${employeeName} as ${status}.`);
      loadStaff();
    }
  };

  const handleAssignRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterForm.employeeId) return;
    const res = await ccFetch('/api/conncloud/staff', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        action: 'assign_roster',
        ...rosterForm,
      }),
    });
    if (res.ok) {
      triggerNotification('Shift assigned to roster.');
      loadStaff();
    }
  };

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 bg-[#111827] border border-white/5 p-2 rounded-xl">
        {[
          { id: 'directory' as const, label: 'Employees Directory', icon: 'fa-users' },
          { id: 'attendance' as const, label: 'Attendance', icon: 'fa-clipboard-user' },
          { id: 'roster' as const, label: 'Shift Roster', icon: 'fa-calendar-week' },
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
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Total Staff</div><div className="text-xl font-bold text-white mt-1">{s?.totalStaff || 0}</div></div>
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Present Today</div><div className="text-xl font-bold text-emerald-400 mt-1">{s?.presentToday || 0}</div></div>
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">On Leave</div><div className="text-xl font-bold text-amber-300 mt-1">{s?.onLeave || 0}</div></div>
        <div className="cc-card"><div className="text-[11px] text-gray-400 uppercase">Attendance Rate</div><div className="text-xl font-bold text-blue-400 mt-1">{s?.attendanceRatePercent || 0}%</div></div>
      </div>

      {loading ? (
        <div className="cc-card py-10 text-center text-xs text-gray-400"><i className="fa-solid fa-spinner fa-spin mr-2"></i>Loading staff...</div>
      ) : tab === 'roster' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAssignRoster} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Assign Shift</h3>
            <select required value={rosterForm.employeeId} onChange={(e) => setRosterForm({ ...rosterForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              <option value="">Select Employee...</option>
              {(data?.employees || []).map((e) => <option key={e.employeeId} value={e.employeeId}>{e.name} ({e.designation})</option>)}
            </select>
            <input type="date" value={rosterForm.date} onChange={(e) => setRosterForm({ ...rosterForm, date: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <div className="grid grid-cols-2 gap-2">
              <select value={rosterForm.shiftLabel} onChange={(e) => setRosterForm({ ...rosterForm, shiftLabel: e.target.value })} className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
                {['Morning', 'Afternoon', 'Evening', 'Night', 'Off'].map((sh) => <option key={sh} value={sh}>{sh}</option>)}
              </select>
              <input placeholder="Station" value={rosterForm.station} onChange={(e) => setRosterForm({ ...rosterForm, station: e.target.value })} className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            </div>
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">Add to Roster</button>
          </form>
          <div className="cc-card lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-3">Scheduled Shifts</h3>
            {!data?.roster.length ? (
              <div className="py-8 text-center text-xs text-gray-500">No shifts scheduled yet.</div>
            ) : (
              <div className="space-y-2">
                {data.roster.map((r) => (
                  <div key={r.rosterId} className="p-3 rounded bg-black/20 border border-white/5 flex justify-between text-xs">
                    <div>
                      <span className="font-bold text-white">{r.employeeName}</span>
                      <span className="text-gray-400 ml-2">{r.station}</span>
                    </div>
                    <span className="font-mono text-amber-300">{r.date} • {r.shiftLabel} ({r.shiftStart}-{r.shiftEnd})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'attendance' ? (
        <div className="cc-card space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Daily Attendance Log</h3>
          {!data?.attendance.length ? (
            <div className="py-8 text-center text-xs text-gray-500">No attendance punches yet. Mark attendance from the Directory tab or connect your biometric webhook to <code className="text-amber-300">/api/conncloud/staff/attendance/webhook</code>.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-gray-500 border-b border-white/5">
                    <th className="py-2 pr-3">Employee</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">In</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attendance.map((a, idx) => (
                    <tr key={`${a.employeeId}-${a.date}-${idx}`} className="border-b border-white/5 text-gray-200">
                      <td className="py-2 pr-3 font-semibold text-white">{a.employeeName}</td>
                      <td className="py-2 pr-3 font-mono">{a.date}</td>
                      <td className="py-2 pr-3 font-mono">{a.inTime || '—'}</td>
                      <td className="py-2 pr-3">{a.source}</td>
                      <td className="py-2 text-right font-bold text-emerald-400">{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAddEmployee} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Add Employee</h3>
            <input required placeholder="Full Name" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <select value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              {['Cinema Manager', 'Projectionist', 'Box Office Cashier', 'F&B Attendant', 'Usher / Housekeeping', 'Security', 'Technician', 'Other'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input placeholder="Phone" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <input placeholder="Shift Timing (e.g. 09:00 - 18:00)" value={empForm.shiftTiming} onChange={(e) => setEmpForm({ ...empForm, shiftTiming: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">Add Staff Member</button>
          </form>

          <div className="cc-card lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-3">Team Roster</h3>
            {!data?.employees.length ? (
              <div className="py-10 text-center text-xs text-gray-500">No employees added yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-gray-500 border-b border-white/5">
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Shift</th>
                      <th className="py-2 text-right">Mark Today</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.employees.map((e) => (
                      <tr key={e.employeeId} className="border-b border-white/5 text-gray-200">
                        <td className="py-2 pr-3 font-semibold text-white">
                          {e.name}
                          <span className="block text-[10px] font-mono text-gray-500">{e.employeeId}</span>
                        </td>
                        <td className="py-2 pr-3">{e.designation}</td>
                        <td className="py-2 pr-3">{e.shiftTiming}</td>
                        <td className="py-2 text-right space-x-1">
                          <button onClick={() => handleMarkAttendance(e.employeeId, e.name, 'Present')} className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30">P</button>
                          <button onClick={() => handleMarkAttendance(e.employeeId, e.name, 'Late')} className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30">L</button>
                          <button onClick={() => handleMarkAttendance(e.employeeId, e.name, 'Absent')} className="px-2 py-0.5 rounded bg-red-500/20 text-red-300 hover:bg-red-500/30">A</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
