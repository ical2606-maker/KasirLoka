import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';
import { ModuleId, PaymentMethod, SalesChannel, SaleTransaction } from '../types';
import { exportToCSV, formatDateTime, formatIDR, formatNumber } from '../utils/format';
import { Modal } from '../components/Modal';

interface SalesRecapModuleProps {
  onNavigate: (mod: ModuleId) => void;
}

const METHODS: ('Semua' | PaymentMethod)[] = ['Semua', 'Tunai', 'QRIS', 'Transfer', 'EDC', 'Split'];
const CHANNELS: ('Semua' | SalesChannel)[] = [
  'Semua',
  'Offline',
  'ShopeeFood',
  'GrabFood',
  'GoFood',
  'Event',
];

export function SalesRecapModule({ onNavigate }: SalesRecapModuleProps) {
  const { state, activeBranch, setActiveBranch, markSalePaid, deleteSale } = useBusiness();
  const [period, setPeriod] = useState<'all' | 'month' | 'today'>('month');
  const [methodFilter, setMethodFilter] = useState<'Semua' | PaymentMethod>('Semua');
  const [channelFilter, setChannelFilter] = useState<'Semua' | SalesChannel>('Semua');
  const [shiftFilter, setShiftFilter] = useState<string>('Semua');
  const [cashierFilter, setCashierFilter] = useState<string>('Semua');
  const [branchScope, setBranchScope] = useState<string>(activeBranch.id);
  const [search, setSearch] = useState('');
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);

  const cashiers = useMemo(() => {
    const s = new Set(state.sales.map((tx) => tx.cashier));
    return ['Semua', ...Array.from(s)];
  }, [state.sales]);

  const branchSales = useMemo(() => {
    return state.sales.filter((tx) => {
      if (branchScope !== 'all' && tx.branchId !== branchScope) return false;
      if (period === 'today') {
        const today = new Date().toISOString().slice(0, 10);
        if (!tx.date.startsWith(today) && !tx.date.startsWith('2026-12-17')) return false;
      }
      return true;
    });
  }, [state.sales, branchScope, period]);

  const filteredSales = useMemo(() => {
    return branchSales.filter((tx) => {
      if (methodFilter !== 'Semua' && tx.paymentMethod !== methodFilter) return false;
      if (channelFilter !== 'Semua' && tx.channel !== channelFilter) return false;
      if (shiftFilter !== 'Semua' && tx.shift !== shiftFilter) return false;
      if (cashierFilter !== 'Semua' && tx.cashier !== cashierFilter) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        const hitInvoice = tx.invoiceNo.toLowerCase().includes(q);
        const hitCustomer = tx.customerName.toLowerCase().includes(q);
        const hitProduct = tx.items.some((i) => i.productName.toLowerCase().includes(q));
        if (!hitInvoice && !hitCustomer && !hitProduct) return false;
      }
      return true;
    });
  }, [branchSales, methodFilter, channelFilter, shiftFilter, cashierFilter, search]);

  const kpis = useMemo(() => {
    const totalOmzet = filteredSales.reduce((s, t) => s + t.total, 0);
    const totalPiutang = filteredSales.reduce(
      (s, t) => s + Math.max(0, t.total - t.paidAmount),
      0
    );
    const totalHpp = filteredSales.reduce((s, t) => s + t.totalHpp, 0);
    const totalQty = filteredSales.reduce(
      (s, t) => s + t.items.reduce((q, i) => q + i.qty, 0),
      0
    );
    const cashInDrawer = filteredSales
      .filter((t) => t.paymentMethod === 'Tunai')
      .reduce((s, t) => s + t.paidAmount, 0);
    const grossProfit = totalOmzet - totalHpp;
    return { totalOmzet, totalPiutang, totalHpp, totalQty, cashInDrawer, grossProfit };
  }, [filteredSales]);

  const handleExport = () => {
    exportToCSV(
      `rekap-penjualan-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'No Invoice',
        'Tanggal',
        'Pelanggan',
        'Kasir',
        'Shift',
        'Channel',
        'Metode',
        'Subtotal',
        'Diskon',
        'Total',
        'HPP',
        'Gross Profit',
        'Status',
      ],
      filteredSales.map((t) => [
        t.invoiceNo,
        t.date,
        t.customerName,
        t.cashier,
        t.shift,
        t.channel,
        t.paymentMethod,
        t.subtotal,
        t.discount,
        t.total,
        t.totalHpp,
        t.total - t.totalHpp,
        t.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Rekap Penjualan</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Catat, filter, dan analisis semua transaksi penjualan outlet & online delivery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'all' | 'month' | 'today')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="month">Periode: Bulan ini</option>
            <option value="today">Periode: Hari ini</option>
            <option value="all">Semua Waktu</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Input di Kasir
          </button>
        </div>
      </div>

      {/* 6 KPI Cards (2x3 Grid matching reference) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Omzet</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(kpis.totalOmzet)}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {filteredSales.length} transaksi tercatat
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Piutang</p>
          <p className="mt-2 text-2xl font-bold text-amber-600 font-mono tabular-nums">
            {formatIDR(kpis.totalPiutang)}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {filteredSales.filter((s) => s.status === 'Piutang').length} invoice belum lunas
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Biaya HPP</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(kpis.totalHpp)}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {kpis.totalOmzet > 0
              ? `${Math.round((kpis.totalHpp / kpis.totalOmzet) * 100)}% dari omzet`
              : '0% dari omzet'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Qty Terjual</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatNumber(kpis.totalQty)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Item menu terjual</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Uang Laci (Tunai)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(kpis.cashInDrawer)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Penerimaan kas tunai periode terpilih</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gross Profit</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {formatIDR(kpis.grossProfit)}
          </p>
          <p className="mt-1 text-xs text-emerald-700 tabular-nums">
            Margin kotor{' '}
            {kpis.totalOmzet > 0
              ? `${((kpis.grossProfit / kpis.totalOmzet) * 100).toFixed(1)}%`
              : '0%'}
          </p>
        </div>
      </div>

      {/* Filter Panel + Table */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5 space-y-4">
          {/* Top toolbar row */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={branchScope}
              onChange={(e) => {
                setBranchScope(e.target.value);
                if (e.target.value !== 'all') setActiveBranch(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Semua Cabang / Event</option>
              {state.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari no invoice, pelanggan, atau nama produk..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={cashierFilter}
              onChange={(e) => setCashierFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              {cashiers.map((c) => (
                <option key={c} value={c}>
                  Kasir: {c}
                </option>
              ))}
            </select>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="Semua">Shift: Semua</option>
              <option value="Pagi">Shift Pagi</option>
              <option value="Siang">Shift Siang</option>
              <option value="Malam">Shift Malam</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setMethodFilter('Semua');
                setChannelFilter('Semua');
                setShiftFilter('Semua');
                setCashierFilter('Semua');
                setSearch('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          </div>

          {/* Interactive Method Filter Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="w-16 shrink-0 font-medium text-slate-500">Metode:</span>
            {METHODS.map((m) => {
              const count =
                m === 'Semua'
                  ? branchSales.length
                  : branchSales.filter((tx) => tx.paymentMethod === m).length;
              const active = methodFilter === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {m} ({count})
                </button>
              );
            })}
          </div>

          {/* Interactive Channel Filter Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="w-16 shrink-0 font-medium text-slate-500">Channel:</span>
            {CHANNELS.map((ch) => {
              const count =
                ch === 'Semua'
                  ? branchSales.length
                  : branchSales.filter((tx) => tx.channel === ch).length;
              const active = channelFilter === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {ch} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* High-Density Sales Table */}
        <div className="overflow-x-auto">
          {filteredSales.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <ReceiptText className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                Belum ada transaksi yang sesuai filter
              </p>
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Buat Transaksi Pertama di Kasir
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3">Invoice & Waktu</th>
                  <th className="px-4 py-3">Pelanggan & Item</th>
                  <th className="px-4 py-3">Channel / Metode</th>
                  <th className="px-4 py-3 text-right">Omzet</th>
                  <th className="px-4 py-3 text-right">HPP</th>
                  <th className="px-4 py-3 text-right">Gross Profit</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((tx) => {
                  const gross = tx.total - tx.totalHpp;
                  const itemQty = tx.items.reduce((s, i) => s + i.qty, 0);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-mono font-semibold text-slate-900">{tx.invoiceNo}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTime(tx.date)} · {tx.shift}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{tx.customerName}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[240px]">
                          {itemQty} item · {tx.items.map((i) => `${i.productName} (${i.qty})`).join(', ')}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        <span className="font-medium text-slate-800">{tx.channel}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>{tx.paymentMethod}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(tx.total)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {formatIDR(tx.totalHpp)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatIDR(gross)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {tx.status === 'Lunas' ? (
                          <span className="font-medium text-emerald-700">Lunas</span>
                        ) : (
                          <div>
                            <span className="font-semibold text-amber-600">Piutang</span>
                            <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                              Sisa {formatIDR(tx.total - tx.paidAmount)}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {tx.status === 'Piutang' && (
                            <button
                              type="button"
                              onClick={() => markSalePaid(tx.id, 'Bank')}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Lunasi
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedSale(tx)}
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Detail transaksi"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSale(tx.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-rose-500 hover:bg-rose-50"
                            title="Hapus transaksi"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Sale Detail Modal */}
      <Modal
        open={Boolean(selectedSale)}
        onClose={() => setSelectedSale(null)}
        title={selectedSale ? `Detail ${selectedSale.invoiceNo}` : ''}
        subtitle={
          selectedSale
            ? `${formatDateTime(selectedSale.date)} · Kasir ${selectedSale.cashier} · Shift ${selectedSale.shift}`
            : ''
        }
      >
        {selectedSale && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <span className="text-slate-500">Pelanggan</span>
                <p className="mt-0.5 font-semibold text-slate-900">{selectedSale.customerName}</p>
              </div>
              <div>
                <span className="text-slate-500">Channel & Pembayaran</span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedSale.channel} · {selectedSale.paymentMethod}
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border-y border-slate-200">
              {selectedSale.items.map((item, i) => (
                <div key={i} className="flex items-center justify-between py-2.5 tabular-nums">
                  <div>
                    <p className="font-semibold text-slate-900">{item.productName}</p>
                    <p className="text-slate-500">
                      {item.qty} × {formatIDR(item.unitPrice)} · HPP {formatIDR(item.unitHpp)}/unit
                    </p>
                  </div>
                  <p className="font-mono font-semibold text-slate-900">
                    {formatIDR(item.qty * item.unitPrice)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 font-mono tabular-nums">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{formatIDR(selectedSale.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Diskon</span>
                <span>-{formatIDR(selectedSale.discount)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Biaya Channel / MDR</span>
                <span>{formatIDR(selectedSale.channelFee)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                <span>Total Tagihan</span>
                <span>{formatIDR(selectedSale.total)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Laba Kotor (Omzet − HPP)</span>
                <span>{formatIDR(selectedSale.total - selectedSale.totalHpp)}</span>
              </div>
            </div>

            {selectedSale.note && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                Catatan: {selectedSale.note}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
