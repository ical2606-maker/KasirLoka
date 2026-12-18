import React, { useMemo, useState } from 'react';
import {
  Award,
  Download,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Truck,
  Users,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';
import { LoyaltyConfig, LoyaltyTier } from '../types';
import { exportToCSV, formatIDR, formatShortDate } from '../utils/format';
import { Modal } from '../components/Modal';

const TIER_STYLES: Record<LoyaltyTier, { card: string; label: string }> = {
  Bronze: { card: 'border-amber-200/80 bg-amber-50/60', label: 'text-amber-800' },
  Silver: { card: 'border-slate-200 bg-slate-50', label: 'text-slate-700' },
  Gold: { card: 'border-yellow-300/80 bg-yellow-50/70', label: 'text-yellow-800' },
  Platinum: { card: 'border-cyan-200 bg-cyan-50/60', label: 'text-cyan-800' },
};

export function CustomersModule() {
  const {
    state,
    addCustomer,
    syncAllCustomerLoyalty,
    addSupplier,
    updateLoyaltyConfig,
    getCustomerTier,
  } = useBusiness();

  const [activeTab, setActiveTab] = useState<'customers' | 'suppliers'>('customers');
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | LoyaltyTier>('all');

  // Modals
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isTierModalOpen, setIsTierModalOpen] = useState(false);
  const [tierDraft, setTierDraft] = useState<LoyaltyConfig>(state.loyalty);

  // Add Customer / Supplier Form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [emailOrContact, setEmailOrContact] = useState('');
  const [categoryOrNotes, setCategoryOrNotes] = useState('');

  const totalCustomerSpend = useMemo(
    () => state.customers.reduce((s, c) => s + c.totalSpent, 0),
    [state.customers]
  );

  const unsyncedCustomers = useMemo(
    () => state.customers.filter((c) => c.unsyncedSpent > 0),
    [state.customers]
  );
  const totalUnsynced = unsyncedCustomers.reduce((s, c) => s + c.unsyncedSpent, 0);

  const tierCounts = useMemo(() => {
    const map: Record<LoyaltyTier, number> = { Bronze: 0, Silver: 0, Gold: 0, Platinum: 0 };
    state.customers.forEach((c) => {
      const { tier } = getCustomerTier(c.totalSpent);
      map[tier] += 1;
    });
    return map;
  }, [state.customers, getCustomerTier]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.customers.filter((c) => {
      const { tier } = getCustomerTier(c.totalSpent);
      if (tierFilter !== 'all' && tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [state.customers, search, tierFilter, getCustomerTier]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [state.suppliers, search]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (activeTab === 'customers') {
      addCustomer({
        name: name.trim(),
        phone: phone.trim() || '-',
        email: emailOrContact.trim() || '-',
        notes: categoryOrNotes.trim() || undefined,
      });
    } else {
      addSupplier({
        name: name.trim(),
        contactPerson: emailOrContact.trim() || '-',
        phone: phone.trim() || '-',
        category: categoryOrNotes.trim() || 'Bahan Baku',
      });
    }
    setName('');
    setPhone('');
    setEmailOrContact('');
    setCategoryOrNotes('');
    setIsAddOpen(false);
  };

  const handleExport = () => {
    if (activeTab === 'customers') {
      exportToCSV(
        'data-pelanggan.csv',
        ['Nama', 'Telepon', 'Email', 'Tier', 'Total Belanja', 'Jumlah Order'],
        filteredCustomers.map((c) => [
          c.name,
          c.phone,
          c.email,
          getCustomerTier(c.totalSpent).tier,
          c.totalSpent,
          c.orderCount,
        ])
      );
    } else {
      exportToCSV(
        'data-supplier.csv',
        ['Nama Supplier', 'PIC', 'Telepon', 'Kategori', 'Total Pembelian', 'Hutang'],
        filteredSuppliers.map((s) => [
          s.name,
          s.contactPerson,
          s.phone,
          s.category,
          s.totalPurchased,
          s.outstandingDebt,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mitra & Pelanggan</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola data pelanggan, program loyalty member, dan daftar supplier bahan baku.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah {activeTab === 'customers' ? 'Pelanggan' : 'Supplier'}
          </button>
        </div>
      </div>

      {/* 2 Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Pelanggan Terdaftar</p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {state.customers.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Akumulasi Belanja Pelanggan</p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {formatIDR(totalCustomerSpend)}
            </p>
          </div>
        </div>
      </div>

      {/* Loyalty Tier Section matching reference */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Loyalty Pelanggan · Kumulatif Selamanya
            </h2>
            <p className="text-xs text-slate-500">
              Diskon otomatis diterapkan di Aplikasi Kasir sesuai tier pelanggan.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <span>{state.loyalty.enabled ? 'Aktif' : 'Nonaktif'}</span>
              <input
                type="checkbox"
                checked={state.loyalty.enabled}
                onChange={(e) =>
                  updateLoyaltyConfig({ ...state.loyalty, enabled: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setTierDraft(state.loyalty);
                setIsTierModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Atur Tier
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {state.loyalty.tiers.map((t) => {
            const style = TIER_STYLES[t.tier];
            const selected = tierFilter === t.tier;
            return (
              <button
                key={t.tier}
                type="button"
                onClick={() => setTierFilter(selected ? 'all' : t.tier)}
                className={`rounded-xl border p-4 text-center transition-all ${style.card} ${
                  selected ? 'ring-2 ring-emerald-500' : 'hover:opacity-90'
                }`}
              >
                <p className={`text-xs font-semibold ${style.label}`}>{t.tier}</p>
                <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {tierCounts[t.tier]}
                </p>
                <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
                  ≥ {formatIDR(t.minSpent)} · Diskon {t.discountPercent}%
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Directory Card */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('customers')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'customers'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Pelanggan ({state.customers.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('suppliers')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'suppliers'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Truck className="h-3.5 w-3.5" />
                Supplier ({state.suppliers.length})
              </button>
            </div>

            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === 'customers'
                    ? 'Cari nama, telepon, atau email pelanggan...'
                    : 'Cari nama supplier, PIC, atau kategori...'
                }
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Unsynced Loyalty Alert Banner matching reference */}
          {activeTab === 'customers' && unsyncedCustomers.length > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-amber-900">
                <span className="font-semibold">{unsyncedCustomers.length} pelanggan</span> memiliki
                belanja <span className="font-mono font-semibold">{formatIDR(totalUnsynced)}</span>{' '}
                yang belum masuk hitungan tier & diskon member di kasir. Sinkronkan agar tier selalu
                akurat.
              </p>
              <button
                type="button"
                onClick={syncAllCustomerLoyalty}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sinkronkan semua
              </button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {activeTab === 'customers' ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Kontak</th>
                  <th className="px-4 py-3">Tier Loyalty</th>
                  <th className="px-4 py-3 text-right">Order</th>
                  <th className="px-4 py-3 text-right">Total Belanja</th>
                  <th className="px-5 py-3 text-right">Transaksi Terakhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((c) => {
                  const tierInfo = getCustomerTier(c.totalSpent);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{c.name}</p>
                        {c.notes && <p className="text-[11px] text-slate-500">{c.notes}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                        <p className="font-mono text-[11px] text-slate-800">{c.phone}</p>
                        <p className="text-[11px] text-slate-500">{c.email}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`font-semibold ${TIER_STYLES[tierInfo.tier].label}`}>
                          {tierInfo.tier}
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-500 tabular-nums">
                          · Diskon {tierInfo.discountPercent}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                        {c.orderCount}×
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(c.totalSpent)}
                        {c.unsyncedSpent > 0 && (
                          <p className="text-[11px] font-normal text-amber-600">
                            +{formatIDR(c.unsyncedSpent)} belum sinkron
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-500 whitespace-nowrap">
                        {formatShortDate(c.lastOrderDate)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3">Nama Supplier</th>
                  <th className="px-4 py-3">PIC & Kontak</th>
                  <th className="px-4 py-3">Kategori Pasokan</th>
                  <th className="px-4 py-3 text-right">Total Pembelian</th>
                  <th className="px-4 py-3 text-right">Sisa Hutang</th>
                  <th className="px-5 py-3 text-right">Pasokan Terakhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{s.name}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="text-slate-800">{s.contactPerson}</p>
                      <p className="font-mono text-[11px] text-slate-500">{s.phone}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{s.category}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatIDR(s.totalPurchased)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      <span className={s.outstandingDebt > 0 ? 'font-semibold text-amber-600' : 'text-emerald-700'}>
                        {s.outstandingDebt > 0 ? formatIDR(s.outstandingDebt) : 'Lunas'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-500 whitespace-nowrap">
                      {formatShortDate(s.lastSupplyDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add Customer / Supplier Modal */}
      <Modal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title={activeTab === 'customers' ? 'Tambah Pelanggan Baru' : 'Tambah Supplier Baru'}
      >
        <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {activeTab === 'customers' ? 'Nama Lengkap / Instansi' : 'Nama Perusahaan Supplier'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">No. WhatsApp / Telepon</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {activeTab === 'customers' ? 'Email' : 'Nama PIC'}
              </label>
              <input
                type="text"
                value={emailOrContact}
                onChange={(e) => setEmailOrContact(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {activeTab === 'customers' ? 'Catatan Preferensi' : 'Kategori Bahan Pasokan'}
            </label>
            <input
              type="text"
              value={categoryOrNotes}
              onChange={(e) => setCategoryOrNotes(e.target.value)}
              placeholder={
                activeTab === 'customers' ? 'Contoh: Pesan tanpa daun bawang' : 'Contoh: Daging & Seafood'
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* Loyalty Tier Config Modal */}
      <Modal
        open={isTierModalOpen}
        onClose={() => setIsTierModalOpen(false)}
        title="Pengaturan Tier Loyalty Pelanggan"
        subtitle="Atur minimum akumulasi belanja dan persentase diskon otomatis di kasir."
      >
        <div className="space-y-3 text-xs">
          {tierDraft.tiers.map((tier, idx) => (
            <div
              key={tier.tier}
              className="grid grid-cols-3 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
            >
              <span className="font-semibold text-slate-900">{tier.tier}</span>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Min. Belanja (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={tier.minSpent}
                  onChange={(e) => {
                    const next = [...tierDraft.tiers];
                    next[idx] = { ...tier, minSpent: Number(e.target.value) || 0 };
                    setTierDraft({ ...tierDraft, tiers: next });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Diskon (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={tier.discountPercent}
                  onChange={(e) => {
                    const next = [...tierDraft.tiers];
                    next[idx] = { ...tier, discountPercent: Number(e.target.value) || 0 };
                    setTierDraft({ ...tierDraft, tiers: next });
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono tabular-nums"
                />
              </div>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsTierModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                updateLoyaltyConfig(tierDraft);
                setIsTierModalOpen(false);
              }}
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Simpan Aturan Tier
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
