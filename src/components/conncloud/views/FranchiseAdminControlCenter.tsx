'use client';

import React, { useState, useEffect } from 'react';
import {
  Building2,
  KeyRound,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Wifi,
  ChevronDown,
  ChevronUp,
  Copy,
  ShieldCheck,
  Film,
  IndianRupee,
  Tag,
  LayoutDashboard,
} from 'lucide-react';

interface ProvisionedFranchise {
  _id?: string;
  franchiseCode: string;
  name: string;
  city: string;
  state: string;
  vistaCinemaId: string;
  provisionKey?: string;
  screenCount: number;
  totalSeatCapacity: number;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  ownerName?: string;
  contactEmail?: string;
  vistaConfig?: {
    dcEngineUrl?: string;
    endpointServerId?: string;
    workstationPrefixes?: string[];
  };
  ownerAccount?: {
    username: string;
    email: string;
  } | null;
  dashboardUrl?: string;
}

interface FranchiseAdminControlCenterProps {
  onSelectFranchise: (franchiseCode: string, targetRoute?: string, franchiseName?: string) => void;
  onFranchiseCreated?: () => void;
  triggerNotification: (msg: string) => void;
}

export default function FranchiseAdminControlCenter({
  onSelectFranchise,
  onFranchiseCreated,
  triggerNotification,
}: FranchiseAdminControlCenterProps) {
  const [franchises, setFranchises] = useState<ProvisionedFranchise[]>([]);
  const [loading, setLoading] = useState(true);

  // Instant Name + Key Provisioning Form
  const [franchiseName, setFranchiseName] = useState('');
  const [franchiseKey, setFranchiseKey] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [screenCount, setScreenCount] = useState('2');
  const [dcEngineUrl, setDcEngineUrl] = useState('http://103.129.101.135/WSVistaDCEngine/DCEngineService.asmx');
  const [workstationPrefixes, setWorkstationPrefixes] = useState('CPKHC, CPKHFC');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const [isProvisioning, setIsProvisioning] = useState(false);
  const [isBulkSeeding, setIsBulkSeeding] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [newlyCreated, setNewlyCreated] = useState<{
    franchise: ProvisionedFranchise;
    credentials: { username: string; email: string; password: string; franchiseCode: string };
  } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const loadFranchises = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/franchises');
      const data = await res.json();
      if (data.success && Array.isArray(data.franchises)) {
        setFranchises(data.franchises);
      }
    } catch (err) {
      console.error('Failed to load franchises:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFranchises();
  }, []);

  const handleTestKey = async () => {
    if (!franchiseKey.trim()) {
      triggerNotification('Enter a Franchise Key first to test Vista POS connection.');
      return;
    }
    setIsTestingKey(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/franchises/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: franchiseKey.trim(), dcEngineUrl: dcEngineUrl.trim() }),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.connected),
        msg: data.message || data.error || 'Connection test completed.',
      });
    } catch (err: any) {
      setTestResult({ ok: false, msg: err.message || 'Failed to test connection.' });
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!franchiseName.trim() || !franchiseKey.trim()) {
      triggerNotification('Please enter both Franchise Name and Franchise Key.');
      return;
    }

    setIsProvisioning(true);
    setNewlyCreated(null);
    try {
      const res = await fetch('/api/admin/franchises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: franchiseName.trim(),
          key: franchiseKey.trim(),
          city: city.trim() || undefined,
          state: stateName.trim() || undefined,
          screenCount: Number(screenCount) || 2,
          dcEngineUrl: dcEngineUrl.trim() || undefined,
          workstationPrefixes,
          ownerName: ownerName.trim() || undefined,
          ownerEmail: ownerEmail.trim() || undefined,
          password: ownerPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setNewlyCreated({ franchise: data.franchise, credentials: data.credentials });
        triggerNotification(`Dashboard ready for ${data.franchise.name} (${data.franchise.franchiseCode})!`);
        setFranchiseName('');
        setFranchiseKey('');
        setCity('');
        setStateName('');
        setOwnerName('');
        setOwnerEmail('');
        setOwnerPassword('');
        setTestResult(null);
        await loadFranchises();
        if (onFranchiseCreated) onFranchiseCreated();
      } else {
        triggerNotification(data.error || 'Failed to provision franchise.');
      }
    } catch (err: any) {
      triggerNotification(err.message || 'Error provisioning franchise.');
    } finally {
      setIsProvisioning(false);
    }
  };

  const handleBulkSeed = async () => {
    setIsBulkSeeding(true);
    try {
      const res = await fetch('/api/admin/franchises/bulk-seed', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        triggerNotification(data.message || 'All 53 network cinemas synced!');
        await loadFranchises();
        if (onFranchiseCreated) onFranchiseCreated();
      } else {
        triggerNotification(data.error || 'Bulk sync failed.');
      }
    } catch (err: any) {
      triggerNotification(err.message || 'Bulk sync error.');
    } finally {
      setIsBulkSeeding(false);
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    triggerNotification(`Copied ${label} to clipboard.`);
  };

  const filtered = franchises.filter(
    (f) =>
      f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.franchiseCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.provisionKey || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0f1624] border border-white/10 rounded-2xl p-6">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-widest mb-1">
            <ShieldCheck className="w-4 h-4" />
            Central Franchise Control Center
          </div>
          <h1 className="text-2xl font-bold text-white">
            Instant Franchise Dashboard Provisioning
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Enter a Franchise Name and Vista Key to immediately spin up the full 4-module dashboard
            (Overview, Movies, Finance, Offers) using Ahilyanagar as the master template.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-right">
            <div className="text-[10px] uppercase text-gray-400 font-bold">Active Franchises</div>
            <div className="text-xl font-black text-emerald-400">{franchises.length}</div>
          </div>
          <button
            type="button"
            onClick={handleBulkSeed}
            disabled={isBulkSeeding}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            title="Sync all 53 CN01–CN96 cinemas from master registry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBulkSeeding ? 'animate-spin' : ''}`} />
            {isBulkSeeding ? 'Syncing 53...' : 'Sync 53 Cinemas'}
          </button>
          <button
            onClick={loadFranchises}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 transition-colors cursor-pointer"
            title="Refresh directory"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Instant Provisioning Card */}
      <div className="bg-[#0f1624] border border-amber-500/20 rounded-2xl p-6 shadow-xl">
        <form onSubmit={handleProvision} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-300 mb-1.5">
                Franchise Name *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={franchiseName}
                  onChange={(e) => setFranchiseName(e.target.value)}
                  placeholder="e.g. Connplex Ahmedabad - Prahladnagar"
                  className="w-full bg-[#07090e] border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-300 mb-1.5">
                Franchise Key (Vista Endpoint / Cinema Key) *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={franchiseKey}
                  onChange={(e) => setFranchiseKey(e.target.value)}
                  placeholder="e.g. 192.168.110.5 or PRHL01"
                  className="w-full bg-[#07090e] border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="md:col-span-3 flex gap-2">
              <button
                type="button"
                onClick={handleTestKey}
                disabled={isTestingKey}
                className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Wifi className={`w-3.5 h-3.5 text-blue-400 ${isTestingKey ? 'animate-pulse' : ''}`} />
                {isTestingKey ? 'Testing...' : 'Test Key'}
              </button>
              <button
                type="submit"
                disabled={isProvisioning}
                className="flex-1 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-60"
              >
                <PlusCircle className="w-4 h-4" />
                {isProvisioning ? 'Creating...' : 'Create Dashboard'}
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                testResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{testResult.msg}</span>
            </div>
          )}

          {/* Optional Advanced Configuration Toggle */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              Optional Vista & Owner Settings (auto-filled if left blank)
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3 pt-3 border-t border-white/10">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City (e.g. Ahmedabad)"
                  className="bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State (e.g. Gujarat)"
                  className="bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  value={screenCount}
                  onChange={(e) => setScreenCount(e.target.value)}
                  placeholder="Screens (default: 2)"
                  className="bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={workstationPrefixes}
                  onChange={(e) => setWorkstationPrefixes(e.target.value)}
                  placeholder="F&B Workstation Prefixes"
                  className="bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={dcEngineUrl}
                  onChange={(e) => setDcEngineUrl(e.target.value)}
                  placeholder="Vista DCEngine URL"
                  className="sm:col-span-2 bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Owner Name (auto if blank)"
                  className="bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Owner Password (auto if blank)"
                  className="bg-[#07090e] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
            )}
          </div>
        </form>

        {/* Newly Provisioned Banner */}
        {newlyCreated && (
          <div className="mt-5 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Dashboard Ready: {newlyCreated.franchise.name} ({newlyCreated.credentials.franchiseCode})
              </div>
              <div className="text-xs text-gray-300 flex flex-wrap gap-4">
                <span>
                  Login ID: <strong className="text-white">{newlyCreated.credentials.username}</strong>
                  <button
                    type="button"
                    onClick={() => copyText(newlyCreated.credentials.username, 'username')}
                    className="ml-1 text-amber-400 hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3 inline" />
                  </button>
                </span>
                <span>
                  Password: <strong className="text-white">{newlyCreated.credentials.password}</strong>
                  <button
                    type="button"
                    onClick={() => copyText(newlyCreated.credentials.password, 'password')}
                    className="ml-1 text-amber-400 hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3 inline" />
                  </button>
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectFranchise(
                    newlyCreated.franchise.franchiseCode,
                    '/conncloud/ahilyanagar',
                    newlyCreated.franchise.name
                  )
                }
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Live Dashboard
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectFranchise(
                    newlyCreated.franchise.franchiseCode,
                    '/conncloud/movies',
                    newlyCreated.franchise.name
                  )
                }
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                Movies
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectFranchise(
                    newlyCreated.franchise.franchiseCode,
                    '/conncloud/finance',
                    newlyCreated.franchise.name
                  )
                }
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                Finance
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectFranchise(
                    newlyCreated.franchise.franchiseCode,
                    '/conncloud/offers',
                    newlyCreated.franchise.name
                  )
                }
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                Offers
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Franchise Directory */}
      <div className="bg-[#0f1624] border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-white">Provisioned Franchises Directory</h2>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, code, city, or key..."
            className="bg-[#07090e] border border-white/10 rounded-xl px-3 py-2 text-xs text-white w-full sm:w-72"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((f) => {
            const isMaster = f.franchiseCode === 'FR-CL16';
            return (
              <div
                key={f.franchiseCode}
                className="bg-[#07090e] border border-white/10 hover:border-amber-500/40 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/20">
                        {f.franchiseCode}
                      </span>
                      {isMaster && (
                        <span className="ml-1.5 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/20">
                          Master Template
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                      {f.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white leading-snug">{f.name}</h3>
                  <div className="text-xs text-gray-400">
                    {f.city}, {f.state} • {f.screenCount} Screens
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono bg-white/5 px-2.5 py-1.5 rounded-lg">
                    Key: <span className="text-amber-300">{f.provisionKey || f.vistaConfig?.endpointServerId || f.vistaCinemaId}</span>
                  </div>
                  {f.ownerAccount && (
                    <div className="text-[11px] text-gray-400">
                      Owner Login: <span className="text-gray-200">{f.ownerAccount.username}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => onSelectFranchise(f.franchiseCode, '/conncloud/ahilyanagar', f.name)}
                    className="py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    title="Overview / Live Revenue"
                  >
                    <LayoutDashboard className="w-3 h-3" /> Live
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFranchise(f.franchiseCode, '/conncloud/movies', f.name)}
                    className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-200 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    title="Movies"
                  >
                    <Film className="w-3 h-3" /> Movies
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFranchise(f.franchiseCode, '/conncloud/finance', f.name)}
                    className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-200 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    title="Finance"
                  >
                    <IndianRupee className="w-3 h-3" /> Finance
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFranchise(f.franchiseCode, '/conncloud/offers', f.name)}
                    className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-gray-200 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    title="Offers & Coupons"
                  >
                    <Tag className="w-3 h-3" /> Offers
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
