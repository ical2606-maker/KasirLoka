import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { computeAvailablePortions, useBusiness } from '../store/BusinessContext';
import { PaymentMethod, Product, SalesChannel, SaleTransaction } from '../types';
import { formatDateTime, formatIDR } from '../utils/format';
import { Modal } from '../components/Modal';

interface CartItem {
  product: Product;
  qty: number;
  note: string;
}

const CHANNELS: { value: SalesChannel; label: string; feeRate: number }[] = [
  { value: 'Offline', label: 'Offline / Dine-in', feeRate: 0 },
  { value: 'GrabFood', label: 'GrabFood (20%)', feeRate: 0.2 },
  { value: 'GoFood', label: 'GoFood (20%)', feeRate: 0.2 },
  { value: 'ShopeeFood', label: 'ShopeeFood (20%)', feeRate: 0.2 },
  { value: 'Event', label: 'Event / Booth', feeRate: 0 },
];

const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer', 'EDC', 'Split'];

export function PosModule() {
  const { state, activeBranch, recordSale, getCustomerTier } = useBusiness();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [walkInName, setWalkInName] = useState('');
  const [channel, setChannel] = useState<SalesChannel>('Offline');
  const [tableLabel, setTableLabel] = useState<string>('Takeaway');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [manualDiscount, setManualDiscount] = useState<number>(0);
  const [isCredit, setIsCredit] = useState(false);
  const [cashReceived, setCashReceived] = useState<number>(0);
  const [orderNote, setOrderNote] = useState('');
  const [receiptSale, setReceiptSale] = useState<SaleTransaction | null>(null);

  const menuProducts = useMemo(
    () => state.products.filter((p) => p.type === 'menu'),
    [state.products]
  );

  const categories = useMemo(() => {
    const set = new Set(menuProducts.map((p) => p.category));
    return ['Semua', ...Array.from(set)];
  }, [menuProducts]);

  const filteredProducts = useMemo(() => {
    return menuProducts.filter((p) => {
      const matchCat = selectedCategory === 'Semua' || p.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [menuProducts, selectedCategory, search]);

  const selectedCustomer = state.customers.find((c) => c.id === selectedCustomerId);
  const customerTierInfo = selectedCustomer ? getCustomerTier(selectedCustomer.totalSpent) : null;

  const subtotal = cart.reduce((acc, item) => acc + item.product.price * item.qty, 0);
  const totalHpp = cart.reduce((acc, item) => acc + item.product.hpp * item.qty, 0);
  const memberDiscount = customerTierInfo
    ? Math.round((subtotal * customerTierInfo.discountPercent) / 100)
    : 0;
  const totalDiscount = Math.min(subtotal, memberDiscount + manualDiscount);
  const grandTotal = Math.max(0, subtotal - totalDiscount);

  const channelCfg = CHANNELS.find((c) => c.value === channel)!;
  const qrisFee = paymentMethod === 'QRIS' ? Math.round(grandTotal * 0.007) : 0;
  const channelFee = Math.round(grandTotal * channelCfg.feeRate) + qrisFee;

  const addToCart = (product: Product) => {
    const avail = computeAvailablePortions(product, state.products);
    if (avail !== null && avail <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (avail !== null && existing.qty >= avail) return prev;
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1, note: '' }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const avail = computeAvailablePortions(item.product, state.products);
          const next = item.qty + delta;
          if (avail !== null && next > avail) return item;
          return { ...item, qty: next };
        })
        .filter((item) => item.qty > 0)
    );
  };

  const updateItemNote = (productId: string, note: string) => {
    setCart((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, note } : item))
    );
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    const paidAmount = isCredit ? 0 : grandTotal;
    const activeShift = state.shifts.find(
      (s) => s.status === 'Aktif' && s.branchId === activeBranch.id
    );
    const created = recordSale({
      date: new Date().toISOString(),
      branchId: activeBranch.id,
      cashier: activeShift?.cashier || 'Ammar Faisal',
      shift: activeShift?.shiftName || 'Pagi',
      channel,
      tableLabel: channel === 'Offline' ? tableLabel : channel,
      paymentMethod,
      customerId: selectedCustomer?.id,
      customerName:
        selectedCustomer?.name || walkInName.trim() || `Pelanggan ${channel}`,
      items: cart.map((c) => ({
        productId: c.product.id,
        productName: c.product.name,
        qty: c.qty,
        unitPrice: c.product.price,
        unitHpp: c.product.hpp,
        note: c.note || undefined,
      })),
      subtotal,
      discount: totalDiscount,
      channelFee,
      total: grandTotal,
      totalHpp,
      paidAmount,
      status: isCredit ? 'Piutang' : 'Lunas',
      note: orderNote.trim() || undefined,
    });

    setReceiptSale(created);
    setCart([]);
    setManualDiscount(0);
    setCashReceived(0);
    setIsCredit(false);
    setOrderNote('');
    setWalkInName('');
  };

  const changeAmount =
    paymentMethod === 'Tunai' && !isCredit ? Math.max(0, cashReceived - grandTotal) : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left: Menu Catalog */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Aplikasi Kasir (POS)
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {activeBranch.name} · Transaksi otomatis tercatat ke stok, rekap penjualan, & cashflow
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari menu atau SKU..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {/* Category Segmented Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Menu Grid */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
            <UtensilsCrossed className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">Menu tidak ditemukan</p>
            <p className="mt-1 text-xs text-slate-500">
              Ubah kata kunci pencarian atau tambah produk jadi di menu Manajemen Stok.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => {
              const inCart = cart.find((i) => i.product.id === product.id);
              const avail = computeAvailablePortions(product, state.products);
              const outOfStock = avail !== null && avail <= 0;
              const lowStock = avail !== null && avail > 0 && avail <= product.minThreshold;
              const marginPct =
                product.price > 0
                  ? Math.round(((product.price - product.hpp) / product.price) * 100)
                  : 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                    outOfStock
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                      : inCart
                      ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:border-emerald-400 hover:bg-slate-50/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-400">
                        {product.sku} · {product.category}
                      </span>
                      {inCart && (
                        <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                          {inCart.qty}x
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                      {product.name}
                    </h3>
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {formatIDR(product.price)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        Margin {marginPct}%
                      </p>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      {outOfStock ? (
                        <span className="font-medium text-rose-600">Bahan Habis</span>
                      ) : avail === null ? (
                        <span className="text-slate-500">Made to order</span>
                      ) : (
                        <span className={lowStock ? 'font-medium text-amber-600' : 'text-slate-500'}>
                          Siap {avail} {product.unit}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Order Cart & Checkout */}
      <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-semibold text-slate-900">Keranjang Pesanan</h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-rose-600 hover:text-rose-700"
              >
                Kosongkan
              </button>
            )}
          </div>

          <div className="p-5 space-y-4">
            {/* Channel & Customer */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Channel Penjualan
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as SalesChannel)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  {CHANNELS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Pelanggan / Member
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Tamu / Walk-in</option>
                  {state.customers.map((c) => {
                    const tier = getCustomerTier(c.totalSpent);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({tier.tier} {tier.discountPercent > 0 ? `-${tier.discountPercent}%` : ''})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {channel === 'Offline' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tipe Pesanan / Meja (Kirim ke Layar Dapur)
                </label>
                <select
                  value={tableLabel}
                  onChange={(e) => setTableLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="Takeaway">Takeaway / Bawa Pulang</option>
                  {state.tables.map((t) => (
                    <option key={t.id} value={t.number}>
                      {t.number} ({t.zone} · {t.status === 'kosong' ? 'Kosong' : 'Terisi'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!selectedCustomerId && (
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Nama pelanggan opsional (contoh: Meja 4 / Kak Budi)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {/* Cart Items List */}
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border-y border-slate-100 py-1">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Klik menu di sebelah kiri untuk menambahkan ke pesanan.
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} className="py-2.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.product.name}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatIDR(item.product.price)} × {item.qty} ={' '}
                          <span className="font-medium text-slate-700">
                            {formatIDR(item.product.price * item.qty)}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          aria-label="Kurangi jumlah"
                        >
                          {item.qty === 1 ? (
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          ) : (
                            <Minus className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          aria-label="Tambah jumlah"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={item.note}
                      onChange={(e) => updateItemNote(item.product.id, e.target.value)}
                      placeholder="Catatan dapur (cth: tidak pedas, tanpa bawang)"
                      className="w-full rounded-md border border-slate-100 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:outline-none"
                    />
                  </div>
                ))
              )}
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`rounded-lg py-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      paymentMethod === pm
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            {/* Discount & Tempo Toggle */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Diskon Manual (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={manualDiscount || ''}
                  onChange={(e) => setManualDiscount(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={isCredit}
                    onChange={(e) => setIsCredit(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Catat Piutang</span>
                </label>
              </div>
            </div>

            {/* Cash Calculator when Tunai */}
            {paymentMethod === 'Tunai' && !isCredit && grandTotal > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">Uang Diterima</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    Kembali: {formatIDR(changeAmount)}
                  </span>
                </div>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={cashReceived || ''}
                  onChange={(e) => setCashReceived(Math.max(0, Number(e.target.value) || 0))}
                  placeholder={String(grandTotal)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[grandTotal, 50000, 100000, 200000].map((amt, idx) => (
                    <button
                      key={`${amt}-${idx}`}
                      type="button"
                      onClick={() => setCashReceived(amt)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-400 hover:text-emerald-700 tabular-nums"
                    >
                      {idx === 0 ? 'Uang Pas' : formatIDR(amt)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Totals Summary */}
            <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal ({cart.reduce((s, i) => s + i.qty, 0)} item)</span>
                <span className="font-mono tabular-nums">{formatIDR(subtotal)}</span>
              </div>
              {memberDiscount > 0 && customerTierInfo && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Diskon Member {customerTierInfo.tier} ({customerTierInfo.discountPercent}%)
                  </span>
                  <span className="font-mono tabular-nums">-{formatIDR(memberDiscount)}</span>
                </div>
              )}
              {manualDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon Promo / Manual</span>
                  <span className="font-mono tabular-nums">-{formatIDR(manualDiscount)}</span>
                </div>
              )}
              {channelFee > 0 && (
                <div className="flex justify-between text-slate-400">
                  <span>Est. Potongan Fee {channel} / QRIS</span>
                  <span className="font-mono tabular-nums">{formatIDR(channelFee)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between pt-1.5 text-slate-900">
                <span className="text-sm font-semibold">Total Bayar</span>
                <span className="text-xl font-bold font-mono tabular-nums">
                  {formatIDR(grandTotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleCheckout}
              className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
            >
              {isCredit ? 'Simpan sebagai Piutang' : `Proses Bayar & Kirim Dapur · ${formatIDR(grandTotal)}`}
            </button>
          </div>
        </div>
      </div>

      {/* Receipt Preview Modal */}
      <Modal
        open={Boolean(receiptSale)}
        onClose={() => setReceiptSale(null)}
        title="Transaksi Berhasil Disimpan"
        subtitle="Stok, rekap penjualan, cashflow, dan shift aktif telah diperbarui otomatis."
        maxWidthClass="max-w-md"
      >
        {receiptSale && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <div className="text-xs">
                <p className="font-semibold">
                  {receiptSale.invoiceNo} · {receiptSale.status}
                </p>
                <p className="text-emerald-700">
                  {formatDateTime(receiptSale.date)} · Kasir: {receiptSale.cashier}
                </p>
              </div>
            </div>

            {/* Thermal Receipt Simulation */}
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 font-mono text-xs text-slate-800 space-y-2.5">
              <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
                <p className="text-sm font-bold text-slate-900">{activeBranch.name}</p>
                <p className="text-[11px] text-slate-500">{activeBranch.address}</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  {receiptSale.invoiceNo} · {receiptSale.channel}
                </p>
              </div>
              <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2.5">
                {receiptSale.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2 tabular-nums">
                    <div>
                      <p className="font-medium text-slate-900">{item.productName}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.qty} × {formatIDR(item.unitPrice)}
                        {item.note ? ` (${item.note})` : ''}
                      </p>
                    </div>
                    <span className="font-semibold">
                      {formatIDR(item.qty * item.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatIDR(receiptSale.subtotal)}</span>
                </div>
                {receiptSale.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Diskon</span>
                    <span>-{formatIDR(receiptSale.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1">
                  <span>TOTAL</span>
                  <span>{formatIDR(receiptSale.total)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Metode ({receiptSale.paymentMethod})</span>
                  <span>{receiptSale.status}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Struk
              </button>
              <button
                type="button"
                onClick={() => setReceiptSale(null)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Transaksi Baru
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
