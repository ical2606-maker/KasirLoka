import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChefHat,
  Flame,
  Settings2,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useBusiness } from '../store/BusinessContext';
import { ModuleId } from '../types';
import { formatIDR, formatNumber } from '../utils/format';
import { Modal } from '../components/Modal';

interface OverviewModuleProps {
  onNavigate: (mod: ModuleId) => void;
}

type MenuQuadrant = 'Semua' | 'Bintang' | 'Laris Tipis' | 'Potensial' | 'Evaluasi';

export function OverviewModule({ onNavigate }: OverviewModuleProps) {
  const { state, activeBranch, updateBranchTargets, adjustStock } = useBusiness();
  const [quadrantFilter, setQuadrantFilter] = useState<MenuQuadrant>('Semua');
  const [isTargetOpen, setIsTargetOpen] = useState(false);
  const [fixedCostInput, setFixedCostInput] = useState(activeBranch.dailyFixedCost);
  const [revTargetInput, setRevTargetInput] = useState(activeBranch.dailyRevenueTarget);

  const branchSales = useMemo(
    () => state.sales.filter((s) => s.branchId === activeBranch.id),
    [state.sales, activeBranch.id]
  );

  // Today's sales (or latest operational day 2026-12-17 for seeded demo continuity)
  const todaySales = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const liveToday = branchSales.filter((s) => s.date.startsWith(todayStr));
    if (liveToday.length > 0) return liveToday;
    return branchSales.filter((s) => s.date.startsWith('2026-12-17'));
  }, [branchSales]);

  // Daily BEP & Target Calculations
  const bepStats = useMemo(() => {
    const todayRevenue = todaySales.reduce((s, t) => s + t.total, 0);
    const todayHpp = todaySales.reduce((s, t) => s + t.totalHpp, 0);
    const todayFees = todaySales.reduce((s, t) => s + t.channelFee, 0);
    const todayNetContribution = todayRevenue - todayHpp - todayFees;

    const fixedCost = Math.max(1, activeBranch.dailyFixedCost);
    const bepPercent = Math.min(100, Math.max(0, Math.round((todayNetContribution / fixedCost) * 100)));
    const remainingToBep = Math.max(0, fixedCost - todayNetContribution);
    const surplusAfterBep = Math.max(0, todayNetContribution - fixedCost);

    const avgContributionPerOrder =
      todaySales.length > 0
        ? Math.max(15000, Math.round(todayNetContribution / todaySales.length))
        : 45000;
    const ordersNeededForBep =
      remainingToBep > 0 ? Math.ceil(remainingToBep / avgContributionPerOrder) : 0;

    const revPercent = Math.min(
      100,
      Math.round((todayRevenue / Math.max(1, activeBranch.dailyRevenueTarget)) * 100)
    );

    return {
      todayRevenue,
      todayNetContribution,
      bepPercent,
      remainingToBep,
      surplusAfterBep,
      ordersNeededForBep,
      revPercent,
      txCount: todaySales.length,
    };
  }, [todaySales, activeBranch]);

  // Food Cost, KDS, Waste, Critical Stock
  const operationalPulse = useMemo(() => {
    const totalRev = branchSales.reduce((s, t) => s + t.total, 0);
    const totalHpp = branchSales.reduce((s, t) => s + t.totalHpp, 0);
    const foodCostRatio = totalRev > 0 ? (totalHpp / totalRev) * 100 : 0;

    const activeKitchen = state.kitchenTickets.filter(
      (k) => k.branchId === activeBranch.id && k.status !== 'selesai'
    );
    const urgentKitchen = activeKitchen.filter((k) => k.priority === 'rush').length;

    const branchWaste = state.wasteLogs.filter((w) => w.branchId === activeBranch.id);
    const totalWasteLoss = branchWaste.reduce((s, w) => s + w.lossValue, 0);

    const occupiedTables = state.tables.filter((t) => t.status !== 'kosong').length;

    const criticalStock = state.products.filter(
      (p) => p.stock !== null && p.stock <= p.minThreshold
    );

    return {
      foodCostRatio,
      activeKitchenCount: activeKitchen.length,
      urgentKitchen,
      totalWasteLoss,
      wasteCount: branchWaste.length,
      occupiedTables,
      totalTables: state.tables.length,
      criticalStock,
    };
  }, [branchSales, state.kitchenTickets, state.wasteLogs, state.tables, state.products, activeBranch.id]);

  // Menu Engineering Matrix (Real F&B Profitability x Popularity analysis)
  const menuEngineering = useMemo(() => {
    const statsMap: Record<
      string,
      { id: string; name: string; category: string; qty: number; revenue: number; profit: number; marginPct: number }
    > = {};

    state.products
      .filter((p) => p.type === 'menu')
      .forEach((p) => {
        statsMap[p.id] = {
          id: p.id,
          name: p.name,
          category: p.category,
          qty: 0,
          revenue: 0,
          profit: 0,
          marginPct: p.price > 0 ? ((p.price - p.hpp) / p.price) * 100 : 0,
        };
      });

    branchSales.forEach((tx) => {
      tx.items.forEach((item) => {
        if (!statsMap[item.productId]) {
          statsMap[item.productId] = {
            id: item.productId,
            name: item.productName,
            category: 'Menu',
            qty: 0,
            revenue: 0,
            profit: 0,
            marginPct:
              item.unitPrice > 0
                ? ((item.unitPrice - item.unitHpp) / item.unitPrice) * 100
                : 0,
          };
        }
        statsMap[item.productId].qty += item.qty;
        statsMap[item.productId].revenue += item.qty * item.unitPrice;
        statsMap[item.productId].profit += item.qty * (item.unitPrice - item.unitHpp);
      });
    });

    const list = Object.values(statsMap);
    const avgQty = list.reduce((s, i) => s + i.qty, 0) / Math.max(1, list.length);
    const avgMargin = list.reduce((s, i) => s + i.marginPct, 0) / Math.max(1, list.length);

    return list
      .map((item) => {
        const highPop = item.qty >= avgQty;
        const highMargin = item.marginPct >= avgMargin;
        let quadrant: Exclude<MenuQuadrant, 'Semua'>;
        let advice: string;
        if (highPop && highMargin) {
          quadrant = 'Bintang';
          advice = 'Pertahankan resep & jadikan menu unggulan';
        } else if (highPop && !highMargin) {
          quadrant = 'Laris Tipis';
          advice = 'Naikkan harga tipis atau bundling minuman';
        } else if (!highPop && highMargin) {
          quadrant = 'Potensial';
          advice = 'Dorong lewat promo & upselling kasir';
        } else {
          quadrant = 'Evaluasi';
          advice = 'Review porsi bahan atau pertimbangkan ganti';
        }
        return { ...item, quadrant, advice };
      })
      .sort((a, b) => b.profit - a.profit);
  }, [state.products, branchSales]);

  const filteredMenuMatrix =
    quadrantFilter === 'Semua'
      ? menuEngineering
      : menuEngineering.filter((m) => m.quadrant === quadrantFilter);

  // Channel Gross vs Net Terima Bersih (after platform fee & MDR)
  const channelPerformance = useMemo(() => {
    const map: Record<string, { channel: string; kotor: number; bersih: number; komisi: number }> =
      {};
    branchSales.forEach((tx) => {
      if (!map[tx.channel]) {
        map[tx.channel] = { channel: tx.channel, kotor: 0, bersih: 0, komisi: 0 };
      }
      map[tx.channel].kotor += tx.total;
      map[tx.channel].komisi += tx.channelFee;
      map[tx.channel].bersih += Math.max(0, tx.total - tx.channelFee);
    });
    return Object.values(map).sort((a, b) => b.kotor - a.kotor);
  }, [branchSales]);

  // Peak Hours Distribution
  const peakHours = useMemo(() => {
    const slots = [
      { label: '09–11', min: 9, max: 11, orders: 0, omzet: 0 },
      { label: '11–13', min: 11, max: 13, orders: 0, omzet: 0 },
      { label: '13–15', min: 13, max: 15, orders: 0, omzet: 0 },
      { label: '15–17', min: 15, max: 17, orders: 0, omzet: 0 },
      { label: '17–20', min: 17, max: 20, orders: 0, omzet: 0 },
      { label: '20–22', min: 20, max: 23, orders: 0, omzet: 0 },
    ];
    branchSales.forEach((tx) => {
      const hour = new Date(tx.date).getUTCHours();
      const slot = slots.find((s) => hour >= s.min && hour < s.max) || slots[1];
      slot.orders += 1;
      slot.omzet += tx.total;
    });
    return slots;
  }, [branchSales]);

  return (
    <div className="space-y-6">
      {/* Page Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-blue-700">
            Command Center Operasional · {activeBranch.name}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Kontrol Profit, Dapur & Menu Harian
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('kitchen')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <ChefHat className="h-4 w-4 text-blue-600" />
            Layar Dapur ({operationalPulse.activeKitchenCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <ShoppingCart className="h-4 w-4" />
            Buka Kasir POS
          </button>
        </div>
      </div>

      {/* FOCAL ANCHOR: Daily Break-Even (BEP) & Target Monitor */}
      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-blue-300 font-medium">
              <Flame className="h-4 w-4 text-amber-400" />
              <span>Monitor Balik Modal Harian (BEP Operasional)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {bepStats.remainingToBep === 0 ? (
                <>
                  Hari ini sudah tembus BEP — profit bersih{' '}
                  <span className="font-mono text-emerald-400 tabular-nums">
                    +{formatIDR(bepStats.surplusAfterBep)}
                  </span>
                </>
              ) : (
                <>
                  Butuh{' '}
                  <span className="font-mono text-amber-300 tabular-nums">
                    {formatIDR(bepStats.remainingToBep)}
                  </span>{' '}
                  margin lagi (~{bepStats.ordersNeededForBep} transaksi) untuk tutup biaya hari ini
                </>
              )}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Biaya tetap harian (sewa, gaji shift, listrik/gas):{' '}
              <span className="font-mono font-semibold text-white tabular-nums">
                {formatIDR(activeBranch.dailyFixedCost)}
              </span>{' '}
              · Kontribusi margin bersih hari ini:{' '}
              <span className="font-mono font-semibold text-blue-200 tabular-nums">
                {formatIDR(bepStats.todayNetContribution)}
              </span>{' '}
              dari {bepStats.txCount} transaksi.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setFixedCostInput(activeBranch.dailyFixedCost);
              setRevTargetInput(activeBranch.dailyRevenueTarget);
              setIsTargetOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Atur Biaya BEP & Target
          </button>
        </div>

        {/* Dual Progress Bars */}
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 border-t border-slate-800 pt-5">
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-300 font-medium">Progress BEP Harian (Margin vs Biaya Tetap)</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {bepStats.bepPercent}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  bepStats.bepPercent >= 100 ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{ width: `${bepStats.bepPercent}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-300 font-medium">
                Target Omzet Hari Ini ({formatIDR(bepStats.todayRevenue)} /{' '}
                {formatIDR(activeBranch.dailyRevenueTarget)})
              </span>
              <span className="font-mono font-semibold text-blue-300 tabular-nums">
                {bepStats.revPercent}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-500 transition-all duration-300"
                style={{ width: `${bepStats.revPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 4 High-Signal F&B Survival KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Rasio Food Cost (HPP)</span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {operationalPulse.foodCostRatio.toFixed(1)}%
          </p>
          <p
            className={`mt-1 text-xs font-medium ${
              operationalPulse.foodCostRatio <= 38
                ? 'text-emerald-700'
                : operationalPulse.foodCostRatio <= 46
                ? 'text-amber-600'
                : 'text-rose-600'
            }`}
          >
            {operationalPulse.foodCostRatio <= 38
              ? 'Ideal untuk F&B (target ≤ 38%)'
              : 'Perlu cek porsi resep & harga jual'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('kitchen')}
          className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-400"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Antrean Dapur & Meja</span>
            <ChefHat className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {operationalPulse.activeKitchenCount} order
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {operationalPulse.urgentKitchen} prioritas · {operationalPulse.occupiedTables}/
            {operationalPulse.totalTables} meja terisi
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-rose-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Kerugian Food Waste</span>
            <Trash2 className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-rose-600 tabular-nums">
            {formatIDR(operationalPulse.totalWasteLoss)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {operationalPulse.wasteCount} kejadian bahan rusak / salah masak
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-amber-400"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Stok Kritis & Habis</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-amber-600 tabular-nums">
            {operationalPulse.criticalStock.length} item
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Klik untuk restok sebelum jam ramai
          </p>
        </button>
      </div>

      {/* Main Analytics Split: Menu Engineering Matrix + Channel Net Reality */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Menu Engineering Matrix (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Menu Engineering Matrix (Profitabilitas Menu)
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Klasifikasi otomatis berdasarkan volume terjual & margin kotor setiap menu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('hpp')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Optimasi HPP
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs">
              {(['Semua', 'Bintang', 'Laris Tipis', 'Potensial', 'Evaluasi'] as MenuQuadrant[]).map(
                (q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuadrantFilter(q)}
                    className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                      quadrantFilter === q
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {q}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3">Menu & Rekomendasi Aksi</th>
                  <th className="px-3 py-3 text-right">Terjual</th>
                  <th className="px-3 py-3 text-right">Margin</th>
                  <th className="px-3 py-3 text-right">Kontribusi Profit</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMenuMatrix.slice(0, 7).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-[11px] text-slate-500">{item.advice}</p>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {formatNumber(item.qty)} porsi
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          item.marginPct >= 55
                            ? 'font-semibold text-emerald-700'
                            : item.marginPct >= 42
                            ? 'text-slate-700'
                            : 'font-semibold text-amber-600'
                        }
                      >
                        {item.marginPct.toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatIDR(item.profit)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap font-semibold">
                      <span
                        className={
                          item.quadrant === 'Bintang'
                            ? 'text-blue-700'
                            : item.quadrant === 'Laris Tipis'
                            ? 'text-amber-600'
                            : item.quadrant === 'Potensial'
                            ? 'text-emerald-700'
                            : 'text-rose-600'
                        }
                      >
                        {item.quadrant}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Channel Net vs Gross + Peak Hours (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Channel Gross vs Net Terima Bersih */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Realita Channel: Kotor vs Terima Bersih
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Membandingkan omzet tercatat dengan uang masuk bersih setelah potongan komisi aplikasi & QRIS.
              </p>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelPerformance} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="channel" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value: unknown) => formatIDR(Number(value) || 0)}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Bar dataKey="kotor" name="Omzet Kotor" fill="#cbd5e1" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="bersih" name="Net Terima Bersih" fill="#2563eb" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Peak Hours Distribution */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Jam Ramai (Peak Hours)</h2>
                <p className="text-xs text-slate-500">Bantu atur jadwal shift dapur & barista</p>
              </div>
              <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            </div>
            <div className="space-y-2.5 text-xs">
              {peakHours.map((slot) => {
                const maxOrders = Math.max(1, ...peakHours.map((s) => s.orders));
                const widthPct = Math.round((slot.orders / maxOrders) * 100);
                return (
                  <div key={slot.label} className="grid grid-cols-12 items-center gap-2">
                    <span className="col-span-3 font-mono text-slate-600 tabular-nums">
                      {slot.label}
                    </span>
                    <div className="col-span-6 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          widthPct >= 80 ? 'bg-blue-600' : 'bg-slate-400'
                        }`}
                        style={{ width: `${Math.max(8, widthPct)}%` }}
                      />
                    </div>
                    <span className="col-span-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                      {slot.orders} ord
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Actionable Critical Stock Quick-Restock Strip */}
      {operationalPulse.criticalStock.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Peringatan Stok Kritis — Siap Restok 1-Klik
              </h2>
              <p className="text-xs text-slate-500">
                Bahan & produk di bawah ambang batas aman. Restok cepat menambah +10 unit dan langsung mencatat pengeluaran bahan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Kelola Semua Stok →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {operationalPulse.criticalStock.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{item.name}</p>
                  <p className="mt-0.5 text-[11px] font-mono text-rose-600 tabular-nums">
                    Sisa {item.stock} {item.unit} · Min {item.minThreshold}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    adjustStock(item.id, 10, {
                      unitCost: item.hpp,
                      account: 'Bank',
                      note: 'Restok cepat dari Beranda',
                    })
                  }
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-600 transition-colors whitespace-nowrap"
                >
                  +10 {item.unit}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Atur Biaya BEP & Target */}
      <Modal
        open={isTargetOpen}
        onClose={() => setIsTargetOpen(false)}
        title={`Target & Biaya Tetap Harian · ${activeBranch.name}`}
        subtitle="Dipakai untuk menghitung kapan bisnis Anda tembus balik modal (BEP) setiap hari."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateBranchTargets(
              activeBranch.id,
              Math.max(50000, fixedCostInput),
              Math.max(100000, revTargetInput)
            );
            setIsTargetOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Biaya Tetap Operasional per Hari (Sewa + Gaji + Listrik/Gas)
            </label>
            <input
              type="number"
              min={0}
              step={10000}
              value={fixedCostInput}
              onChange={(e) => setFixedCostInput(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Target Omzet Harian (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={revTargetInput}
              onChange={(e) => setRevTargetInput(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsTargetOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
            >
              Simpan Target
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
