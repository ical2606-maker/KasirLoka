import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileDown,
  Landmark,
  LayoutGrid,
  Scale,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useBusiness } from '../store/BusinessContext';
import { formatDateTime, formatIDR, formatShortDate } from '../utils/format';

type DataSourceMode = 'combined' | 'cashflow' | 'recap';
type ReportTab = 'summary' | 'pnl' | 'balance' | 'cashflow' | 'ledger' | 'receivables' | 'tax';

const PERIODS = [
  { id: '2026-12', label: 'Des 2026', range: '1 Desember 2026 - 31 Desember 2026', factor: 1 },
  { id: '2026-11', label: 'Nov 2026', range: '1 November 2026 - 30 November 2026', factor: 1.18 },
  { id: '2026-10', label: 'Okt 2026', range: '1 Oktober 2026 - 31 Oktober 2026', factor: 1.09 },
  { id: '2026-09', label: 'Sep 2026', range: '1 September 2026 - 30 September 2026', factor: 0.96 },
  { id: '2026-08', label: 'Agu 2026', range: '1 Agustus 2026 - 31 Agustus 2026', factor: 1.04 },
  { id: '2026-07', label: 'Jul 2026', range: '1 Juli 2026 - 31 Juli 2026', factor: 0.91 },
];

export function FinancialReportModule() {
  const { state, markSalePaid } = useBusiness();
  const [selectedPeriodId, setSelectedPeriodId] = useState('2026-12');
  const [sourceMode, setSourceMode] = useState<DataSourceMode>('combined');
  const [activeTab, setActiveTab] = useState<ReportTab>('summary');

  const periodObj = PERIODS.find((p) => p.id === selectedPeriodId) || PERIODS[0];

  const metrics = useMemo(() => {
    const f = periodObj.factor;
    const recapRevenue = Math.round(state.sales.reduce((s, t) => s + t.total, 0) * f);
    const recapHpp = Math.round(state.sales.reduce((s, t) => s + t.totalHpp, 0) * f);
    const recapFees = Math.round(state.sales.reduce((s, t) => s + t.channelFee, 0) * f);
    const recapDiscount = Math.round(state.sales.reduce((s, t) => s + t.discount, 0) * f);

    const cfIncome = Math.round(
      state.cashflow.filter((c) => c.type === 'income').reduce((s, c) => s + c.amount, 0) * f
    );
    const cfOpexEntries = state.cashflow.filter(
      (c) => c.type === 'expense' && c.category !== 'Bahan Baku'
    );
    const cfAllExpense = Math.round(
      state.cashflow.filter((c) => c.type === 'expense').reduce((s, c) => s + c.amount, 0) * f
    );
    const cfOpex = Math.round(cfOpexEntries.reduce((s, c) => s + c.amount, 0) * f);

    let revenue = recapRevenue;
    let cogs = recapHpp;
    let opex = cfOpex + recapFees;

    if (sourceMode === 'cashflow') {
      revenue = cfIncome;
      cogs = Math.round(
        state.cashflow
          .filter((c) => c.type === 'expense' && c.category === 'Bahan Baku')
          .reduce((s, c) => s + c.amount, 0) * f
      );
      opex = cfOpex;
    } else if (sourceMode === 'recap') {
      revenue = recapRevenue;
      cogs = recapHpp;
      opex = recapFees;
    }

    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - opex;
    const grossMargin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
    const netMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    const receivablesList = state.sales.filter((s) => s.status === 'Piutang');
    const totalReceivables = receivablesList.reduce(
      (s, t) => s + Math.max(0, t.total - t.paidAmount),
      0
    );

    const inventoryValue = state.products.reduce((s, p) => s + (p.stock ?? 0) * p.hpp, 0);
    const fixedAssetsValue = state.assets.reduce((s, a) => s + a.value, 0);
    const totalInitialCapital = state.branches.reduce((s, b) => s + b.initialCapital, 0);
    const totalDebts = state.debts
      .filter((d) => d.status === 'Belum Lunas')
      .reduce((s, d) => s + d.amount, 0);
    const cashBalance = Math.max(0, totalInitialCapital + cfIncome - cfAllExpense);

    // Expense breakdown by category
    const expenseByCat: Record<string, number> = {};
    cfOpexEntries.forEach((c) => {
      expenseByCat[c.category] = (expenseByCat[c.category] || 0) + Math.round(c.amount * f);
    });
    if (sourceMode !== 'cashflow' && recapFees > 0) {
      expenseByCat['Komisi Platform & MDR QRIS'] = recapFees;
    }

    return {
      revenue,
      cogs,
      opex,
      grossProfit,
      netProfit,
      grossMargin,
      netMargin,
      recapDiscount,
      receivablesList,
      totalReceivables,
      inventoryValue,
      fixedAssetsValue,
      totalInitialCapital,
      totalDebts,
      cashBalance,
      expenseByCat,
      orderCount: Math.round(state.sales.length * f),
      pphFinal: Math.round(revenue * 0.005),
    };
  }, [state, periodObj, sourceMode]);

  const sixMonthTrend = useMemo(() => {
    const baseRev = state.sales.reduce((s, t) => s + t.total, 0);
    const baseHpp = state.sales.reduce((s, t) => s + t.totalHpp, 0);
    const baseOpex = state.cashflow
      .filter((c) => c.type === 'expense' && c.category !== 'Bahan Baku')
      .reduce((s, c) => s + c.amount, 0);

    return [...PERIODS].reverse().map((p) => {
      const pendapatan = Math.round(baseRev * p.factor);
      const labaBersih = Math.round((baseRev - baseHpp) * p.factor - baseOpex * (0.9 + p.factor * 0.1));
      return {
        bulan: p.label.replace(' 2026', ''),
        pendapatan,
        labaBersih: Math.max(0, labaBersih),
      };
    });
  }, [state.sales, state.cashflow]);

  const reportTabs: { id: ReportTab; label: string; icon: React.ReactNode }[] = [
    { id: 'summary', label: 'Ringkasan', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'pnl', label: 'Laba Rugi', icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { id: 'balance', label: 'Neraca', icon: <Scale className="h-3.5 w-3.5" /> },
    { id: 'cashflow', label: 'Arus Kas', icon: <ArrowLeftRight className="h-3.5 w-3.5" /> },
    { id: 'ledger', label: 'Buku Besar', icon: <BookOpen className="h-3.5 w-3.5" /> },
    {
      id: 'receivables',
      label: `Piutang (${metrics.receivablesList.length})`,
      icon: <Clock className="h-3.5 w-3.5" />,
    },
    { id: 'tax', label: 'Pelaporan Pajak', icon: <Landmark className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Laporan Keuangan</h1>
          <p className="mt-0.5 text-sm text-slate-500">{periodObj.range}</p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
        >
          <FileDown className="h-4 w-4" />
          Export PDF / Cetak
        </button>
      </div>

      {/* Period Quick Selector Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500 mr-1">Periode:</span>
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPeriodId(p.id)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                selectedPeriodId === p.id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">{periodObj.range}</span>
      </div>

      {/* Sumber Data 3-Card Radio Selector matching reference */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <p className="text-xs font-semibold text-slate-500">Sumber Data Laporan</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(
            [
              {
                id: 'combined',
                title: 'Rekap + Cashflow',
                desc: 'Gabungan Rekap Penjualan (omzet & HPP) dengan biaya operasional dari Cashflow Bisnis.',
              },
              {
                id: 'cashflow',
                title: 'Cashflow Saja',
                desc: 'Berbasis arus kas masuk & keluar aktual dari Cashflow Bisnis (cash basis).',
              },
              {
                id: 'recap',
                title: 'Rekap Saja',
                desc: 'Hanya data Rekap Penjualan (pendapatan, HPP, potongan platform) tanpa beban operasional.',
              },
            ] as { id: DataSourceMode; title: string; desc: string }[]
          ).map((item) => {
            const active = sourceMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSourceMode(item.id)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  active
                    ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <p
                  className={`text-xs font-semibold ${
                    active ? 'text-emerald-800' : 'text-slate-900'
                  }`}
                >
                  {item.title}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tabs Navigation Bar matching reference */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-2">
        {reportTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: RINGKASAN */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Total Pendapatan</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {formatIDR(metrics.revenue)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {metrics.orderCount} pesanan tercatat
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Laba Kotor</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
                {formatIDR(metrics.grossProfit)}
              </p>
              <p className="mt-1 text-xs text-emerald-700 tabular-nums">
                Margin {metrics.grossMargin.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Laba Bersih</p>
              <p
                className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
                  metrics.netProfit >= 0 ? 'text-slate-900' : 'text-rose-600'
                }`}
              >
                {formatIDR(metrics.netProfit)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Net Margin {metrics.netMargin.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Piutang Usaha</p>
              <p className="mt-2 text-2xl font-bold text-amber-600 font-mono tabular-nums">
                {formatIDR(metrics.totalReceivables)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {metrics.receivablesList.length} transaksi belum lunas
              </p>
            </div>
          </div>

          {/* 6-Month Revenue & Net Profit Trend Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Tren 6 Bulan Terakhir</h2>
                <p className="text-xs text-slate-500">Perbandingan Pendapatan Kotor dan Laba Bersih</p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="font-medium text-blue-600">■ Pendapatan</span>
                <span className="font-medium text-emerald-600">■ Laba Bersih</span>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sixMonthTrend}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="bulan" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`}
                  />
                  <Tooltip
                    formatter={(value: unknown) => formatIDR(Number(value) || 0)}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="pendapatan"
                    name="Pendapatan"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fill="url(#revGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="labaBersih"
                    name="Laba Bersih"
                    stroke="#059669"
                    strokeWidth={2.5}
                    fill="url(#netGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LABA RUGI */}
      {activeTab === 'pnl' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-base font-bold text-slate-900">Laporan Laba Rugi (Profit & Loss)</h2>
            <p className="text-xs text-slate-500">{periodObj.range}</p>
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-1.5">
              <span className="font-semibold text-slate-800">Pendapatan Penjualan Bersih</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatIDR(metrics.revenue)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 text-slate-600">
              <span>Harga Pokok Penjualan (HPP / Bahan Baku)</span>
              <span className="font-mono text-rose-600 tabular-nums">-{formatIDR(metrics.cogs)}</span>
            </div>
            <div className="flex justify-between border-y border-slate-200 bg-slate-50/70 px-3 py-2.5 font-bold text-slate-900">
              <span>Laba Kotor (Gross Profit · {metrics.grossMargin.toFixed(1)}%)</span>
              <span className="font-mono text-emerald-700 tabular-nums">
                {formatIDR(metrics.grossProfit)}
              </span>
            </div>

            <div className="pt-2 space-y-2">
              <p className="font-semibold text-slate-700">Beban Operasional & Channel</p>
              {Object.entries(metrics.expenseByCat).map(([cat, amt]) => (
                <div key={cat} className="flex justify-between pl-3 text-slate-600">
                  <span>{cat}</span>
                  <span className="font-mono text-rose-600 tabular-nums">-{formatIDR(amt)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-800">
                <span>Total Beban Operasional</span>
                <span className="font-mono text-rose-600 tabular-nums">-{formatIDR(metrics.opex)}</span>
              </div>
            </div>

            <div className="flex justify-between rounded-xl bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-950">
              <span>Laba Bersih (Net Profit · {metrics.netMargin.toFixed(1)}%)</span>
              <span className="font-mono tabular-nums">{formatIDR(metrics.netProfit)}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NERACA */}
      {activeTab === 'balance' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
              Aktiva (Aset)
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Kas, Bank & Payment Gateway</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(metrics.cashBalance)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Piutang Usaha</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(metrics.totalReceivables)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Persediaan Bahan & Produk (Nilai HPP)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(metrics.inventoryValue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Aset Tetap (Peralatan Kitchen & Bar)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(metrics.fixedAssetsValue)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
                <span>Total Aktiva</span>
                <span className="font-mono tabular-nums">
                  {formatIDR(
                    metrics.cashBalance +
                      metrics.totalReceivables +
                      metrics.inventoryValue +
                      metrics.fixedAssetsValue
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
              Kewajiban & Ekuitas
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Hutang Usaha / Supplier</span>
                <span className="font-mono font-semibold text-amber-600 tabular-nums">
                  {formatIDR(metrics.totalDebts)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Modal Disetor & Aset Awal</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatIDR(
                    metrics.totalInitialCapital + metrics.fixedAssetsValue + metrics.inventoryValue
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Laba Periode Berjalan</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatIDR(metrics.netProfit)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
                <span>Total Kewajiban & Ekuitas</span>
                <span className="font-mono tabular-nums">
                  {formatIDR(
                    metrics.totalDebts +
                      metrics.totalInitialCapital +
                      metrics.fixedAssetsValue +
                      metrics.inventoryValue +
                      metrics.netProfit
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ARUS KAS */}
      {activeTab === 'cashflow' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 text-xs">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
            Laporan Arus Kas (Statement of Cash Flows)
          </h2>
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <span className="text-slate-600">Arus Kas Masuk Operasional (Penjualan & Piutang)</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                +{formatIDR(
                  state.cashflow
                    .filter((c) => c.type === 'income')
                    .reduce((s, c) => s + c.amount, 0)
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Arus Kas Keluar Operasional (Bahan & Biaya)</span>
              <span className="font-mono font-semibold text-rose-600 tabular-nums">
                -{formatIDR(
                  state.cashflow
                    .filter((c) => c.type === 'expense')
                    .reduce((s, c) => s + c.amount, 0)
                )}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
              <span>Saldo Kas Akhir Semua Cabang</span>
              <span className="font-mono tabular-nums">{formatIDR(metrics.cashBalance)}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: BUKU BESAR */}
      {activeTab === 'ledger' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Buku Besar Transaksi ({state.cashflow.length} entri)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Akun</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3 text-right">Debit</th>
                  <th className="px-5 py-3 text-right">Kredit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.cashflow.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-slate-600 whitespace-nowrap">
                      {formatShortDate(c.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                      {c.account}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{c.description}</td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                      {c.type === 'income' ? formatIDR(c.amount) : '-'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-rose-600 tabular-nums whitespace-nowrap">
                      {c.type === 'expense' ? formatIDR(c.amount) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: PIUTANG */}
      {activeTab === 'receivables' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Daftar Piutang Belum Lunas</h2>
              <p className="text-xs text-slate-500">
                Total tagihan tertunda: <span className="font-mono font-semibold text-amber-600">{formatIDR(metrics.totalReceivables)}</span>
              </p>
            </div>
          </div>
          {metrics.receivablesList.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Semua invoice sudah lunas. Tidak ada piutang tertunda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.receivablesList.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {tx.customerName} · <span className="font-mono text-slate-600">{tx.invoiceNo}</span>
                    </p>
                    <p className="text-slate-500">
                      {formatDateTime(tx.date)} · Total {formatIDR(tx.total)} · Terbayar{' '}
                      {formatIDR(tx.paidAmount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-amber-600 tabular-nums">
                      Sisa {formatIDR(tx.total - tx.paidAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => markSalePaid(tx.id, 'Bank')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Tandai Lunas
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: PELAPORAN PAJAK UMKM */}
      {activeTab === 'tax' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Estimasi Pajak PPh Final UMKM (0,5% · PP 55/2022)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Khusus UMKM Orang Pribadi, omzet kumulatif sampai Rp 500 juta/tahun bebas pajak (0%).
              Simulasi di bawah menghitung tarif 0,5% dari omzet bruto periode berjalan.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Dasar Pengenaan Pajak (Omzet)</p>
              <p className="mt-1.5 text-xl font-bold font-mono text-slate-900 tabular-nums">
                {formatIDR(metrics.revenue)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Tarif PPh Final UMKM</p>
              <p className="mt-1.5 text-xl font-bold font-mono text-slate-900 tabular-nums">0,5%</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-xs text-emerald-800">Estimasi Pajak Terutang</p>
              <p className="mt-1.5 text-xl font-bold font-mono text-emerald-700 tabular-nums">
                {formatIDR(metrics.pphFinal)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
