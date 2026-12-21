'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ccFetch, dateRangeToQuery, formatINR } from '../../../lib/conncloudClient';

interface FnBViewProps {
  selectedCinemaId: string;
  selectedDateRange: string;
  triggerNotification: (msg: string) => void;
  initialSubSection?: string;
}

export type FnBSubSection = 'overview' | 'catalog' | 'inventory' | 'wastage';

interface FnBItemRow {
  itemCode: string;
  name: string;
  category: string;
  retailPrice: number;
  costPrice: number;
  stockQty: number;
  reorderLevel: number;
  unit: string;
  supplier?: string;
}

interface WastageRow {
  wastageId: string;
  itemCode: string;
  itemName: string;
  quantity: number;
  unit: string;
  costImpact: number;
  reason: string;
  date: string;
  reportedBy: string;
}

interface FnBPayload {
  kpis: {
    fnbRevenue: number;
    sph: number;
    activeSkuCount: number;
    lowStockCount: number;
    totalUnitsSold: number;
    totalWastageCost: number;
    foodCostPercent: number;
    grossMarginPercent: number;
  };
  items: FnBItemRow[];
  lowStockItems: FnBItemRow[];
  wastageLogs: WastageRow[];
}

export default function FnBView({
  selectedCinemaId,
  selectedDateRange,
  triggerNotification,
  initialSubSection,
}: FnBViewProps) {
  const resolveTab = (sec?: string): FnBSubSection => {
    const s = String(sec || '').toLowerCase();
    if (s.includes('wast')) return 'wastage';
    if (s.includes('invent') || s.includes('stock')) return 'inventory';
    if (s.includes('catalog') || s.includes('product') || s.includes('combo')) return 'catalog';
    return 'overview';
  };

  const [tab, setTab] = useState<FnBSubSection>(() => resolveTab(initialSubSection));
  const [data, setData] = useState<FnBPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [skuForm, setSkuForm] = useState({
    name: '',
    category: 'Popcorn',
    retailPrice: '',
    costPrice: '',
    stockQty: '50',
    reorderLevel: '20',
    unit: 'units',
    supplier: '',
  });
  const [wasteForm, setWasteForm] = useState({
    itemCode: '',
    quantity: '1',
    reason: 'Expired',
    notes: '',
  });

  useEffect(() => {
    if (initialSubSection) setTab(resolveTab(initialSubSection));
  }, [initialSubSection]);

  const loadFnB = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ccFetch(
        `/api/conncloud/fnb?cinemaId=${encodeURIComponent(selectedCinemaId)}&${dateRangeToQuery(selectedDateRange)}`
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load F&B data.');
      } else {
        setData(json);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to F&B API.');
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, selectedDateRange]);

  useEffect(() => {
    loadFnB();
  }, [loadFnB]);

  const handleAddSku = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await ccFetch('/api/conncloud/fnb', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        action: 'create_item',
        ...skuForm,
        retailPrice: Number(skuForm.retailPrice),
        costPrice: Number(skuForm.costPrice || 0),
        stockQty: Number(skuForm.stockQty || 0),
        reorderLevel: Number(skuForm.reorderLevel || 20),
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      triggerNotification(`Added F&B item ${json.item.name}.`);
      setSkuForm({ ...skuForm, name: '', retailPrice: '', costPrice: '' });
      loadFnB();
    } else {
      triggerNotification(json.error || 'Failed to add item.');
    }
  };

  const handleAdjustStock = async (itemCode: string, stockDelta: number) => {
    const res = await ccFetch('/api/conncloud/fnb', {
      method: 'PUT',
      body: JSON.stringify({ cinemaId: selectedCinemaId, itemCode, stockDelta }),
    });
    if (res.ok) {
      triggerNotification(`Stock updated (${stockDelta > 0 ? `+${stockDelta}` : stockDelta}).`);
      loadFnB();
    }
  };

  const handleLogWastage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteForm.itemCode) return;
    const res = await ccFetch('/api/conncloud/fnb', {
      method: 'POST',
      body: JSON.stringify({
        cinemaId: selectedCinemaId === 'all' ? 'FR-CL16' : selectedCinemaId,
        action: 'log_wastage',
        ...wasteForm,
        quantity: Number(wasteForm.quantity || 1),
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      triggerNotification(`Wastage logged (${json.wastage.wastageId}).`);
      setWasteForm({ itemCode: '', quantity: '1', reason: 'Expired', notes: '' });
      loadFnB();
    } else {
      triggerNotification(json.error || 'Failed to log wastage.');
    }
  };

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 bg-[#111827] border border-white/5 p-2 rounded-xl">
        {[
          { id: 'overview' as const, label: 'Overview', icon: 'fa-popcorn' },
          { id: 'catalog' as const, label: 'Menu & SKUs', icon: 'fa-utensils' },
          { id: 'inventory' as const, label: 'Inventory & Alerts', icon: 'fa-boxes-stacked' },
          { id: 'wastage' as const, label: 'Wastage Log', icon: 'fa-trash-can' },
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
          <div className="text-[11px] text-gray-400 uppercase">F&amp;B Revenue</div>
          <div className="text-xl font-bold text-amber-300 mt-1">{formatINR(k?.fnbRevenue || 0)}</div>
          <div className="text-[10px] text-gray-500">SPH: {formatINR(k?.sph || 0)}</div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Active SKUs</div>
          <div className="text-xl font-bold text-white mt-1">{k?.activeSkuCount || 0}</div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Low-Stock Alerts</div>
          <div className={`text-xl font-bold mt-1 ${(k?.lowStockCount || 0) > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {k?.lowStockCount || 0}
          </div>
        </div>
        <div className="cc-card">
          <div className="text-[11px] text-gray-400 uppercase">Gross Margin / Wastage</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{k?.grossMarginPercent || 0}%</div>
          <div className="text-[10px] text-red-300">Wastage: {formatINR(k?.totalWastageCost || 0)}</div>
        </div>
      </div>

      {loading ? (
        <div className="cc-card py-10 text-center text-xs text-gray-400"><i className="fa-solid fa-spinner fa-spin mr-2"></i>Loading F&amp;B...</div>
      ) : tab === 'wastage' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleLogWastage} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Log Wastage</h3>
            <select required value={wasteForm.itemCode} onChange={(e) => setWasteForm({ ...wasteForm, itemCode: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              <option value="">Select SKU...</option>
              {(data?.items || []).map((i) => <option key={i.itemCode} value={i.itemCode}>{i.name} ({i.stockQty} left)</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={1} value={wasteForm.quantity} onChange={(e) => setWasteForm({ ...wasteForm, quantity: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <select value={wasteForm.reason} onChange={(e) => setWasteForm({ ...wasteForm, reason: e.target.value })} className="px-2 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
                {['Expired', 'Spilled', 'Machine Failure', 'Damaged', 'Sampling', 'Other'].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <input placeholder="Notes" value={wasteForm.notes} onChange={(e) => setWasteForm({ ...wasteForm, notes: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">Record Wastage</button>
          </form>
          <div className="cc-card lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-3">Recent Wastage Logs</h3>
            {!data?.wastageLogs.length ? (
              <div className="py-8 text-center text-xs text-gray-500">No wastage logged in this range.</div>
            ) : (
              <div className="space-y-2">
                {data.wastageLogs.map((w) => (
                  <div key={w.wastageId} className="p-3 rounded bg-black/20 border border-white/5 flex justify-between text-xs">
                    <div>
                      <span className="font-bold text-white">{w.itemName}</span>
                      <span className="text-gray-400 ml-2">({w.quantity} {w.unit} • {w.reason})</span>
                      <div className="text-[10px] text-gray-500">{w.date} • by {w.reportedBy}</div>
                    </div>
                    <span className="text-red-400 font-bold">{formatINR(w.costImpact)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAddSku} className="cc-card space-y-3 h-fit">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">Add F&amp;B Item</h3>
            <input required placeholder="Item Name" value={skuForm.name} onChange={(e) => setSkuForm({ ...skuForm, name: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            <select value={skuForm.category} onChange={(e) => setSkuForm({ ...skuForm, category: e.target.value })} className="w-full px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white">
              {['Popcorn', 'Beverages', 'Hot Food', 'Combos', 'Packaged Snacks', '3D Glasses'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" min={0} placeholder="Retail Price" value={skuForm.retailPrice} onChange={(e) => setSkuForm({ ...skuForm, retailPrice: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <input type="number" min={0} placeholder="Cost Price" value={skuForm.costPrice} onChange={(e) => setSkuForm({ ...skuForm, costPrice: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <input type="number" min={0} placeholder="Stock Qty" value={skuForm.stockQty} onChange={(e) => setSkuForm({ ...skuForm, stockQty: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
              <input type="number" min={0} placeholder="Reorder Level" value={skuForm.reorderLevel} onChange={(e) => setSkuForm({ ...skuForm, reorderLevel: e.target.value })} className="px-3 py-2 rounded bg-black/30 border border-white/10 text-xs text-white" />
            </div>
            <button type="submit" className="cc-btn cc-btn-primary w-full justify-center text-xs py-2">Add SKU</button>
          </form>

          <div className="cc-card lg:col-span-2">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-3">
              {tab === 'inventory' ? 'Inventory Stock & Low-Stock Alerts' : 'Menu Catalog'}
            </h3>
            {!data?.items.length ? (
              <div className="py-10 text-center text-xs text-gray-500">No F&amp;B items configured yet. Add one using the form.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-gray-500 border-b border-white/5">
                      <th className="py-2 pr-3">Item</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3 text-right">Price</th>
                      <th className="py-2 pr-3 text-right">Stock</th>
                      <th className="py-2 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => {
                      const isLow = item.stockQty <= item.reorderLevel;
                      return (
                        <tr key={item.itemCode} className="border-b border-white/5 text-gray-200">
                          <td className="py-2 pr-3 font-semibold text-white">
                            {item.name}
                            <span className="block text-[10px] font-mono text-gray-500">{item.itemCode}</span>
                          </td>
                          <td className="py-2 pr-3">{item.category}</td>
                          <td className="py-2 pr-3 text-right">{formatINR(item.retailPrice)}</td>
                          <td className={`py-2 pr-3 text-right font-bold ${isLow ? 'text-red-400' : 'text-emerald-400'}`}>
                            {item.stockQty} {item.unit} {isLow && '⚠'}
                          </td>
                          <td className="py-2 text-right space-x-1">
                            <button onClick={() => handleAdjustStock(item.itemCode, -5)} className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10">-5</button>
                            <button onClick={() => handleAdjustStock(item.itemCode, 10)} className="px-2 py-0.5 rounded bg-blue-600/30 text-blue-200 hover:bg-blue-600/50">+10</button>
                          </td>
                        </tr>
                      );
                    })}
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
