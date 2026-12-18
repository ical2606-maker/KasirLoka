import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Clock,
  Eye,
  Flame,
  Layers,
  LogOut,
  Package,
  Search,
  ShoppingCart,
  Store,
  Trash2,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';
import { PosModule } from '../modules/PosModule';
import { KitchenModule } from '../modules/KitchenModule';
import { ShiftReportModule } from '../modules/FnbToolsModules';
import { Product, StaffRole, WasteLog } from '../types';

type StaffTabId = 'pos' | 'kitchen' | 'production' | 'shift';

const ROLE_LABELS: Record<StaffRole, string> = {
  kasir: 'Kasir & Operasional',
  dapur: 'Tim Dapur (KDS)',
  produksi: 'Tim Produksi & Stok',
};

const ROLE_TABS: Record<StaffRole, StaffTabId[]> = {
  kasir: ['pos', 'kitchen', 'production', 'shift'],
  dapur: ['kitchen', 'production'],
  produksi: ['production', 'kitchen'],
};

const DEFAULT_TAB_BY_ROLE: Record<StaffRole, StaffTabId> = {
  kasir: 'pos',
  dapur: 'kitchen',
  produksi: 'production',
};

const STAGE_LABELS: Record<string, string> = {
  raw: 'Bahan Baku',
  semi: 'Setengah Jadi',
  finished: 'Produk Jadi',
};

const WASTE_REASONS: WasteLog['reason'][] = [
  'Basi / Kedaluwarsa',
  'Salah Masak',
  'Tumpah / Rusak',
  'Sisa Tutup Toko',
];

function StaffProductionWasteView() {
  const { state, activeBranch, executeBatchProduction, recordWaste } = useBusiness();

  const [stageFilter, setStageFilter] = useState<'all' | 'raw' | 'semi' | 'finished'>('all');
  const [search, setSearch] = useState('');

  // Batch Production State
  const [selectedProdId, setSelectedProdId] = useState('');
  const [batchCount, setBatchCount] = useState('1');
  const [customYield, setCustomYield] = useState('');
  const [prodMessage, setProdMessage] = useState<string | null>(null);

  // Waste Logging State
  const [wasteProdId, setWasteProdId] = useState('');
  const [wasteQty, setWasteQty] = useState('1');
  const [wasteReason, setWasteReason] = useState<WasteLog['reason']>('Basi / Kedaluwarsa');
  const [wasteNote, setWasteNote] = useState('');
  const [wasteMessage, setWasteMessage] = useState<string | null>(null);

  const operationalProducts = useMemo(
    () =>
      state.products.filter(
        (p) =>
          p.branchId === activeBranch.id &&
          (p.type === 'raw' || p.type === 'semi' || p.type === 'finished')
      ),
    [state.products, activeBranch.id]
  );

  const producibleProducts = useMemo(
    () =>
      operationalProducts.filter(
        (p) => (p.type === 'semi' || p.type === 'finished') && p.recipe && p.recipe.length > 0
      ),
    [operationalProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return operationalProducts.filter((p) => {
      if (stageFilter !== 'all' && p.type !== stageFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [operationalProducts, stageFilter, search]);

  const lowStockCount = useMemo(
    () =>
      operationalProducts.filter(
        (p) => p.stock !== null && p.stock <= p.minThreshold
      ).length,
    [operationalProducts]
  );

  const recentWaste = useMemo(
    () =>
      state.wasteLogs
        .filter((w) => w.branchId === activeBranch.id)
        .slice(0, 8),
    [state.wasteLogs, activeBranch.id]
  );

  const selectedProduct: Product | undefined = producibleProducts.find(
    (p) => p.id === selectedProdId
  );

  const handleRunProduction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    const batches = Math.max(0.1, Number(batchCount) || 1);
    const yieldNum = customYield.trim() ? Math.max(1, Number(customYield) || 0) : undefined;
    executeBatchProduction(selectedProduct.id, batches, yieldNum);
    const totalOut = yieldNum ?? Math.round((selectedProduct.batchYield || 1) * batches);
    setProdMessage(
      `Produksi ${selectedProduct.name} (+${totalOut} ${selectedProduct.unit}) berhasil dicatat & stok bahan otomatis terpotong.`
    );
    setBatchCount('1');
    setCustomYield('');
    setTimeout(() => setProdMessage(null), 5000);
  };

  const handleLogWaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteProdId) return;
    const qtyNum = Math.max(0.1, Number(wasteQty) || 0);
    const target = operationalProducts.find((p) => p.id === wasteProdId);
    if (!target || qtyNum <= 0) return;
    recordWaste({
      productId: target.id,
      qty: qtyNum,
      reason: wasteReason,
      note: wasteNote.trim() || undefined,
    });
    setWasteMessage(`Waste ${target.name} (${qtyNum} ${target.unit}) berhasil dicatat.`);
    setWasteQty('1');
    setWasteNote('');
    setTimeout(() => setWasteMessage(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Operational Summary Strip (Zero Financial Values) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Item Operasional</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {operationalProducts.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Bahan baku, adonan & produk jadi</p>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Stok Menipis / Habis</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-600 tabular-nums">
            {lowStockCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Segera lapor owner untuk restok</p>
        </div>
        <div className="rounded-2xl border border-teal-200/80 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Resep Siap Produksi</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-teal-700 tabular-nums">
            {producibleProducts.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Otomatis potong bahan saat produksi</p>
        </div>
      </div>

      {/* Action Forms: Batch Production & Waste Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Batch Production Card */}
        <form
          onSubmit={handleRunProduction}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Flame className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Catat Produksi Batch
              </h3>
              <p className="text-xs text-slate-500">
                Masak adonan setengah jadi atau bungkus produk jadi (stok bahan terpotong otomatis).
              </p>
            </div>
          </div>

          {prodMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{prodMessage}</span>
            </div>
          )}

          {producibleProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
              Belum ada produk Setengah Jadi atau Produk Jadi yang memiliki resep. Minta pemilik
              outlet menambahkan resep terlebih dahulu.
            </div>
          ) : (
            <>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Pilih Item yang Diproduksi
                  </label>
                  <select
                    required
                    value={selectedProdId}
                    onChange={(e) => setSelectedProdId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="">-- Pilih adonan / produk jadi --</option>
                    {producibleProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{STAGE_LABELS[p.type]}] {p.name} (Stok: {p.stock ?? 0} {p.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Jumlah Batch</label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      required
                      value={batchCount}
                      onChange={(e) => setBatchCount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Hasil Jadi Aktual (Opsional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={customYield}
                      onChange={(e) => setCustomYield(e.target.value)}
                      placeholder={
                        selectedProduct
                          ? `Default: ${Math.round(
                              (selectedProduct.batchYield || 1) * (Number(batchCount) || 1)
                            )} ${selectedProduct.unit}`
                          : 'Sesuai standar'
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>

                {selectedProduct && selectedProduct.recipe && selectedProduct.recipe.length > 0 && (
                  <div className="rounded-xl bg-slate-50 p-3.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-600">
                      Bahan yang akan terpotong otomatis:
                    </p>
                    <ul className="space-y-1">
                      {selectedProduct.recipe.map((ing) => {
                        const src = state.products.find((p) => p.id === ing.productId);
                        const need = +(ing.qty * (Number(batchCount) || 1)).toFixed(2);
                        const short = src && src.stock !== null && src.stock < need;
                        return (
                          <li
                            key={ing.productId}
                            className="flex items-center justify-between text-[11px]"
                          >
                            <span className="text-slate-700">{src?.name || 'Bahan'}</span>
                            <span
                              className={`font-mono font-semibold ${
                                short ? 'text-rose-600' : 'text-slate-800'
                              }`}
                            >
                              -{need} {src?.unit || ''} (Sisa: {src?.stock ?? 0})
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={!selectedProduct}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
              >
                <Layers className="h-4 w-4" />
                <span>Simpan Hasil Produksi</span>
              </button>
            </>
          )}
        </form>

        {/* Food Waste Form Card */}
        <form
          onSubmit={handleLogWaste}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <Trash2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Catat Bahan Rusak / Food Waste
              </h3>
              <p className="text-xs text-slate-500">
                Laporkan bahan basi, tumpah, atau salah masak agar stok gudang tetap akurat.
              </p>
            </div>
          </div>

          {wasteMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{wasteMessage}</span>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Pilih Bahan / Produk</label>
              <select
                required
                value={wasteProdId}
                onChange={(e) => setWasteProdId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="">-- Pilih item --</option>
                {operationalProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stok: {p.stock ?? 0} {p.unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Jumlah Terbuang</label>
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  required
                  value={wasteQty}
                  onChange={(e) => setWasteQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Alasan</label>
                <select
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value as WasteLog['reason'])}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  {WASTE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">Catatan (Opsional)</label>
              <input
                type="text"
                value={wasteNote}
                onChange={(e) => setWasteNote(e.target.value)}
                placeholder="cth: Kukusan terlalu lama, kulit sobek"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!wasteProdId}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Catat Waste & Potong Stok</span>
          </button>
        </form>
      </div>

      {/* Live Stock Checklist (Operational Only — No HPP / Rupiah Values) */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Cek Stok Gudang & Dapur
            </h3>
            <p className="text-xs text-slate-500">
              Pantau sisa stok bahan baku, adonan, dan produk jadi secara real-time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'raw', 'semi', 'finished'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStageFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  stageFilter === tab
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab === 'all' ? 'Semua' : STAGE_LABELS[tab]}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 border-b border-slate-100 bg-slate-50/60">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama bahan atau kategori..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Item</th>
                <th className="px-4 py-3 font-semibold">Tahap</th>
                <th className="px-4 py-3 font-semibold text-right">Sisa Stok</th>
                <th className="px-4 py-3 font-semibold text-right">Batas Min</th>
                <th className="px-5 py-3 font-semibold text-right">Kondisi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    Belum ada data stok pada kategori ini.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const qty = p.stock ?? 0;
                  const status =
                    qty <= 0 ? 'Habis' : qty <= p.minThreshold ? 'Menipis' : 'Aman';
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-[11px] text-slate-400">{p.category}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {STAGE_LABELS[p.type] || p.type}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {qty} {p.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                        {p.minThreshold} {p.unit}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold">
                        <span
                          className={
                            status === 'Habis'
                              ? 'text-rose-600'
                              : status === 'Menipis'
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Operational Waste Log (No Cost Column) */}
      {recentWaste.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h4 className="font-display text-sm font-bold text-slate-900">
            Catatan Waste Terbaru
          </h4>
          <div className="divide-y divide-slate-100 text-xs">
            {recentWaste.map((w) => (
              <div key={w.id} className="flex items-center justify-between py-2.5 gap-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    {w.productName}{' '}
                    <span className="font-mono text-rose-600">
                      -{w.qty} {w.unit}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {w.reason}
                    {w.note ? ` · ${w.note}` : ''}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">{w.date}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function StaffShell() {
  const {
    user,
    activeBranch,
    activeStaffProfile,
    staffPreviewMode,
    staffPreviewRole,
    setStaffPreview,
    signOut,
    state,
  } = useBusiness();

  const effectiveRole: StaffRole = staffPreviewMode
    ? staffPreviewRole
    : activeStaffProfile?.role || 'kasir';

  const allowedTabs = ROLE_TABS[effectiveRole];
  const [activeTab, setActiveTab] = useState<StaffTabId>(DEFAULT_TAB_BY_ROLE[effectiveRole]);

  useEffect(() => {
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab(DEFAULT_TAB_BY_ROLE[effectiveRole]);
    }
  }, [effectiveRole, allowedTabs, activeTab]);

  const activeKitchenCount = useMemo(
    () =>
      state.kitchenTickets.filter(
        (t) => t.branchId === activeBranch.id && t.status !== 'selesai'
      ).length,
    [state.kitchenTickets, activeBranch.id]
  );

  const tabMeta: Record<
    StaffTabId,
    { label: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    pos: { label: 'Kasir POS', icon: ShoppingCart },
    kitchen: { label: 'Layar Dapur & Meja', icon: ChefHat },
    production: { label: 'Produksi & Stok', icon: Package },
    shift: { label: 'Shift Kasir', icon: Clock },
  };

  const displayName = staffPreviewMode
    ? `Preview (${ROLE_LABELS[effectiveRole]})`
    : activeStaffProfile?.staffName || user?.displayName || 'Karyawan';

  return (
    <div className="min-h-screen bg-[#F2F6F4] text-slate-900 flex flex-col">
      {/* Owner Preview Banner (Only shown when Owner clicks Preview Tampilan Karyawan) */}
      {staffPreviewMode && (
        <div className="no-print bg-amber-500 text-slate-950 px-4 py-2.5">
          <div className="mx-auto max-w-[1360px] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Eye className="h-4 w-4 shrink-0" />
              <span>
                Mode Preview Karyawan — Ini tampilan yang dilihat staf Anda (tanpa akses keuangan,
                laba rugi, atau HPP).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium">Coba peran:</span>
              {(['kasir', 'dapur', 'produksi'] as StaffRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setStaffPreview(true, role)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition-colors ${
                    staffPreviewRole === role
                      ? 'bg-slate-950 text-white'
                      : 'bg-amber-400/70 text-slate-950 hover:bg-amber-400'
                  }`}
                >
                  {role}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setStaffPreview(false)}
                className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-900 shadow-2xs hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke Mode Owner</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Distinct Operational Top Navigation Bar (Clean Light Emerald Workspace, No Dark Finance Sidebar) */}
      <header className="no-print sticky top-0 z-30 border-b border-emerald-200/70 bg-white">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            {/* Operational Brand & Outlet */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white font-display font-bold text-sm">
                KL
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                    {activeBranch.name || activeStaffProfile?.outletName || 'Outlet Operasional'}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold text-emerald-700">
                    · Mode Karyawan
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                  <Store className="h-3 w-3 text-emerald-600 shrink-0" />
                  <span>{displayName}</span>
                  <span>·</span>
                  <span className="font-medium text-slate-700">{ROLE_LABELS[effectiveRole]}</span>
                </p>
              </div>
            </div>

            {/* Right Session Control */}
            <div className="flex items-center gap-2 shrink-0">
              {!staffPreviewMode && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              )}
            </div>
          </div>

          {/* Large Touch-Friendly Operational Tabs */}
          <nav className="flex items-center gap-2 overflow-x-auto pb-3 pt-1">
            {allowedTabs.map((tabId) => {
              const meta = tabMeta[tabId];
              const Icon = meta.icon;
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100/90 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{meta.label}</span>
                  {tabId === 'kitchen' && activeKitchenCount > 0 && (
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        active ? 'text-emerald-100' : 'text-amber-600'
                      }`}
                    >
                      ({activeKitchenCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Operational Viewport */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-[1360px]">
          {activeTab === 'pos' && <PosModule />}
          {activeTab === 'kitchen' && (
            <KitchenModule
              onNavigate={(mod) => {
                if (mod === 'pos' && allowedTabs.includes('pos')) setActiveTab('pos');
              }}
            />
          )}
          {activeTab === 'production' && <StaffProductionWasteView />}
          {activeTab === 'shift' && <ShiftReportModule />}
        </div>
      </main>
    </div>
  );
}
