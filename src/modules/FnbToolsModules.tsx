import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Clock,
  FileText,
  Percent,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';
import { formatDateTime, formatIDR } from '../utils/format';

/* ============================================================================
 * 1. INVOICE GENERATOR (B2B / CATERING F&B)
 * ========================================================================== */
export function InvoiceGeneratorModule() {
  const { activeBranch, state } = useBusiness();
  const [invoiceNo, setInvoiceNo] = useState(`INV-CAT-${new Date().getFullYear()}1201`);
  const [clientName, setClientName] = useState('PT Maju Karya Nusantara');
  const [clientAddress, setClientAddress] = useState('Menara Kuningan Lt. 12, Jakarta Selatan');
  const [dueDate, setDueDate] = useState('2026-12-24');
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(25000);
  const [notes, setNotes] = useState(
    `Pembayaran via transfer ke rekening ${activeBranch.bankAccount} a.n. ${activeBranch.name}.`
  );
  const [items, setItems] = useState([
    { id: '1', name: 'Paket Kenyang 2 (Lunch Box Kantor)', qty: 25, price: 37000 },
    { id: '2', name: 'Es Kopi Susu Gula Aren 250ml', qty: 25, price: 18000 },
  ]);

  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const taxAmount = Math.round((Math.max(0, subtotal - discount) * taxRate) / 100);
  const total = Math.max(0, subtotal - discount) + taxAmount;

  const addItem = () => {
    const sample = state.products.find((p) => p.type === 'menu');
    setItems((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        name: sample?.name || 'Menu Catering',
        qty: 10,
        price: sample?.price || 25000,
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Invoice Generator</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Buat invoice profesional untuk pesanan catering kantor, event, dan reseller F&B.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
        >
          <Printer className="h-4 w-4" />
          Cetak / Simpan PDF
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Builder */}
        <div className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-xs no-print">
          <h2 className="text-sm font-semibold text-slate-900">Detail Invoice</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Nomor Invoice</label>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Jatuh Tempo</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-600 mb-1">Kepada (Nama Klien)</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 mb-1">Alamat Klien</label>
            <input
              type="text"
              value={clientAddress}
              onChange={(e) => setClientAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Item Pesanan</span>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item
              </button>
            </div>
            {items.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, name: e.target.value };
                    setItems(next);
                  }}
                  className="col-span-6 rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  type="number"
                  min={1}
                  value={item.qty}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, qty: Math.max(1, Number(e.target.value) || 1) };
                    setItems(next);
                  }}
                  className="col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 font-mono tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={item.price}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, price: Math.max(0, Number(e.target.value) || 0) };
                    setItems(next);
                  }}
                  className="col-span-3 rounded-lg border border-slate-200 px-2 py-1.5 font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setItems(items.filter((i) => i.id !== item.id))}
                  className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Diskon (Rp)</label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Pajak / PB1 (%)</label>
              <input
                type="number"
                min={0}
                max={20}
                value={taxRate}
                onChange={(e) => setTaxRate(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-600 mb-1">Catatan Pembayaran</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
        </div>

        {/* Live A4 Preview */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-8 space-y-6">
          <div className="flex items-start justify-between border-b border-slate-200 pb-6">
            <div>
              <div className="inline-flex items-center gap-2 text-emerald-700">
                <FileText className="h-5 w-5" />
                <span className="text-lg font-bold text-slate-900">{activeBranch.name}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500 max-w-xs">{activeBranch.address}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-bold tracking-tight text-slate-900">INVOICE</p>
              <p className="mt-1 font-mono text-xs text-slate-600">{invoiceNo}</p>
              <p className="mt-0.5 text-xs text-slate-500">Jatuh Tempo: {dueDate}</p>
            </div>
          </div>

          <div className="text-xs">
            <p className="font-semibold text-slate-500">Ditagihkan Kepada:</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{clientName}</p>
            <p className="text-slate-600">{clientAddress}</p>
          </div>

          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-3">Deskripsi Menu / Paket</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                <th className="py-2.5 px-3 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-3 font-medium text-slate-900">{item.name}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{item.qty}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatIDR(item.price)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatIDR(item.qty * item.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatIDR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon</span>
                  <span>-{formatIDR(discount)}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Pajak ({taxRate}%)</span>
                  <span>{formatIDR(taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                <span>Total Tagihan</span>
                <span>{formatIDR(total)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Instruksi Pembayaran</p>
            <p className="mt-1">{notes}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. KALKULATOR HPP OTOMATIS (RECIPE COSTING -> SAVE TO PRODUCTS)
 * ========================================================================== */
export function HppCalculatorModule() {
  const { activeBranch, upsertProduct } = useBusiness();
  const [menuName, setMenuName] = useState('Salmon Mentai Cheese Melt');
  const [category, setCategory] = useState('Mentai Series');
  const [yieldPortions, setYieldPortions] = useState(1);
  const [packagingCost, setPackagingCost] = useState(1850);
  const [overheadPct, setOverheadPct] = useState(10);
  const [targetMarginPct, setTargetMarginPct] = useState(58);
  const [platformFeePct, setPlatformFeePct] = useState(20);
  const [savedNotice, setSavedNotice] = useState(false);

  const [ingredients, setIngredients] = useState([
    { id: '1', name: 'Fillet Salmon Fresh', buyPrice: 215000, buyQty: 1000, useQty: 55, unit: 'gr' },
    { id: '2', name: 'Beras Jepang Matang', buyPrice: 28000, buyQty: 1000, useQty: 140, unit: 'gr' },
    { id: '3', name: 'Saus Mentai House Blend', buyPrice: 74000, buyQty: 1000, useQty: 40, unit: 'gr' },
    { id: '4', name: 'Nori Tabur & Tobiko', buyPrice: 95000, buyQty: 500, useQty: 8, unit: 'gr' },
  ]);

  const recipeCalc = useMemo(() => {
    const ingredientCost = ingredients.reduce(
      (sum, ing) => sum + (ing.buyQty > 0 ? (ing.buyPrice / ing.buyQty) * ing.useQty : 0),
      0
    );
    const basePerPortion = ingredientCost / Math.max(1, yieldPortions) + packagingCost;
    const overhead = basePerPortion * (overheadPct / 100);
    const totalHpp = Math.round(basePerPortion + overhead);

    const recommendedDineIn =
      targetMarginPct < 95
        ? Math.ceil(totalHpp / (1 - targetMarginPct / 100) / 500) * 500
        : totalHpp * 2;

    const recommendedOnline =
      platformFeePct < 90
        ? Math.ceil(recommendedDineIn / (1 - platformFeePct / 100) / 500) * 500
        : recommendedDineIn;

    const grossProfitDineIn = recommendedDineIn - totalHpp;

    return {
      ingredientCost: Math.round(ingredientCost),
      overhead: Math.round(overhead),
      totalHpp,
      recommendedDineIn,
      recommendedOnline,
      grossProfitDineIn,
    };
  }, [ingredients, yieldPortions, packagingCost, overheadPct, targetMarginPct, platformFeePct]);

  const handleSaveToCatalog = () => {
    if (!menuName.trim()) return;
    upsertProduct({
      sku: `P-${Math.floor(3000 + Math.random() * 6000)}`,
      name: menuName.trim(),
      category,
      type: 'menu',
      unit: 'porsi',
      stock: null,
      minThreshold: 10,
      hpp: recipeCalc.totalHpp,
      price: recipeCalc.recommendedDineIn,
      branchId: activeBranch.id,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kalkulator HPP Otomatis
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Hitung modal resep per porsi secara akurat sekaligus rekomendasi harga Dine-in & Online Delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveToCatalog}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
        >
          <Save className="h-4 w-4" />
          Simpan ke Katalog POS & Stok
        </button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Menu "{menuName}" berhasil ditambahkan ke Produk Jadi (Stok & Aplikasi Kasir POS)!
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-600 mb-1">Nama Menu / Resep</label>
              <input
                type="text"
                value={menuName}
                onChange={(e) => setMenuName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-medium"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Kategori</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">Komposisi Bahan Baku</span>
              <button
                type="button"
                onClick={() =>
                  setIngredients((prev) => [
                    ...prev,
                    {
                      id: String(Date.now()),
                      name: 'Bahan Baru',
                      buyPrice: 20000,
                      buyQty: 1000,
                      useQty: 25,
                      unit: 'gr',
                    },
                  ])
                }
                className="inline-flex items-center gap-1 font-semibold text-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Bahan
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-2">Nama Bahan</th>
                    <th className="py-2 px-1.5">Harga Beli</th>
                    <th className="py-2 px-1.5">Isi Kemasan</th>
                    <th className="py-2 px-1.5">Takaran Pakai</th>
                    <th className="py-2 pl-1.5 text-right">Biaya</th>
                    <th className="py-2 w-6"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ingredients.map((ing, idx) => {
                    const cost =
                      ing.buyQty > 0 ? Math.round((ing.buyPrice / ing.buyQty) * ing.useQty) : 0;
                    return (
                      <tr key={ing.id}>
                        <td className="py-2 pr-2">
                          <input
                            type="text"
                            value={ing.name}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...ing, name: e.target.value };
                              setIngredients(next);
                            }}
                            className="w-full rounded-md border border-slate-200 px-2 py-1.5"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            type="number"
                            value={ing.buyPrice}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...ing, buyPrice: Number(e.target.value) || 0 };
                              setIngredients(next);
                            }}
                            className="w-24 rounded-md border border-slate-200 px-2 py-1.5 font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            type="number"
                            value={ing.buyQty}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...ing, buyQty: Math.max(1, Number(e.target.value) || 1) };
                              setIngredients(next);
                            }}
                            className="w-20 rounded-md border border-slate-200 px-2 py-1.5 font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            type="number"
                            value={ing.useQty}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...ing, useQty: Math.max(0, Number(e.target.value) || 0) };
                              setIngredients(next);
                            }}
                            className="w-20 rounded-md border border-slate-200 px-2 py-1.5 font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2 pl-1.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatIDR(cost)}
                        </td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setIngredients(ingredients.filter((i) => i.id !== ing.id))}
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-4">
            <div>
              <label className="block text-slate-600 mb-1">Hasil (Porsi)</label>
              <input
                type="number"
                min={1}
                value={yieldPortions}
                onChange={(e) => setYieldPortions(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Kemasan (Rp)</label>
              <input
                type="number"
                min={0}
                value={packagingCost}
                onChange={(e) => setPackagingCost(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Overhead (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={overheadPct}
                onChange={(e) => setOverheadPct(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Target Margin (%)</label>
              <input
                type="number"
                min={10}
                max={85}
                value={targetMarginPct}
                onChange={(e) => setTargetMarginPct(Math.max(10, Number(e.target.value) || 50))}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Summary Output Panel */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700">
              <Calculator className="h-4 w-4" />
              <h2 className="text-sm font-semibold text-slate-900">Hasil Perhitungan HPP</h2>
            </div>

            <div className="space-y-2 text-xs font-mono tabular-nums border-b border-slate-200 pb-4">
              <div className="flex justify-between text-slate-600">
                <span>Total Bahan Baku / Batch</span>
                <span>{formatIDR(recipeCalc.ingredientCost)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Kemasan per Porsi</span>
                <span>{formatIDR(packagingCost)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Alokasi Gas, Listrik & Overhead ({overheadPct}%)</span>
                <span>{formatIDR(recipeCalc.overhead)}</span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-bold text-slate-900">
                <span>HPP Final per Porsi</span>
                <span>{formatIDR(recipeCalc.totalHpp)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <p className="text-[11px] font-medium text-emerald-800">
                  Rekomendasi Harga Dine-in
                </p>
                <p className="mt-1 text-xl font-bold font-mono text-emerald-700 tabular-nums">
                  {formatIDR(recipeCalc.recommendedDineIn)}
                </p>
                <p className="mt-1 text-[11px] text-emerald-800 tabular-nums">
                  Profit {formatIDR(recipeCalc.grossProfitDineIn)}/porsi
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-slate-600">Harga GoFood / GrabFood</p>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={platformFeePct}
                    onChange={(e) => setPlatformFeePct(Number(e.target.value) || 0)}
                    className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-right font-mono text-[11px]"
                    title="Komisi aplikasi (%)"
                  />
                </div>
                <p className="mt-1 text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {formatIDR(recipeCalc.recommendedOnline)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Sudah termasuk markup komisi {platformFeePct}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. KALKULATOR PROMO & BUNDLING
 * ========================================================================== */
export function PromoCalculatorModule() {
  const { state } = useBusiness();
  const finished = state.products.filter((p) => p.type === 'menu');
  const [selectedId, setSelectedId] = useState(finished[0]?.id || '');
  const [promoType, setPromoType] = useState<'percent' | 'nominal' | 'bogo'>('percent');
  const [discountVal, setDiscountVal] = useState(15);
  const [currentMonthlyQty, setCurrentMonthlyQty] = useState(120);

  const product = finished.find((p) => p.id === selectedId) || finished[0];

  const sim = useMemo(() => {
    if (!product) return null;
    const normalMargin = product.price - product.hpp;
    let promoPrice = product.price;
    let effectiveHpp = product.hpp;

    if (promoType === 'percent') {
      promoPrice = Math.round(product.price * (1 - discountVal / 100));
    } else if (promoType === 'nominal') {
      promoPrice = Math.max(0, product.price - discountVal);
    } else {
      // Buy 1 Get 1: customer pays 1x price, kitchen makes 2x HPP
      promoPrice = product.price;
      effectiveHpp = product.hpp * 2;
    }

    const promoMargin = promoPrice - effectiveHpp;
    const promoMarginPct = promoPrice > 0 ? (promoMargin / promoPrice) * 100 : 0;
    const normalMonthlyProfit = normalMargin * currentMonthlyQty;
    const breakEvenQty =
      promoMargin > 0 ? Math.ceil(normalMonthlyProfit / promoMargin) : Infinity;
    const extraVolumePct =
      breakEvenQty !== Infinity && currentMonthlyQty > 0
        ? Math.round(((breakEvenQty - currentMonthlyQty) / currentMonthlyQty) * 100)
        : null;

    return {
      normalMargin,
      promoPrice,
      effectiveHpp,
      promoMargin,
      promoMarginPct,
      breakEvenQty,
      extraVolumePct,
    };
  }, [product, promoType, discountVal, currentMonthlyQty]);

  if (!product || !sim) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kalkulator Promo</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Simulasikan promo diskon atau Buy 1 Get 1 sebelum dipasang agar margin bisnis tetap aman.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Pilih Menu dari Katalog</label>
            <select
              value={product.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-medium"
            >
              {finished.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — Jual {formatIDR(p.price)} (HPP {formatIDR(p.hpp)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1.5">Skema Promo</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'percent', label: 'Diskon %' },
                  { id: 'nominal', label: 'Potongan Rp' },
                  { id: 'bogo', label: 'Buy 1 Get 1' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setPromoType(s.id);
                    if (s.id === 'percent') setDiscountVal(15);
                    if (s.id === 'nominal') setDiscountVal(5000);
                  }}
                  className={`rounded-lg py-2 font-semibold ${
                    promoType === s.id
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {promoType !== 'bogo' && (
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {promoType === 'percent' ? 'Besaran Diskon (%)' : 'Potongan Harga (Rp)'}
              </label>
              <input
                type="number"
                min={0}
                value={discountVal}
                onChange={(e) => setDiscountVal(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
          )}

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Rata-rata Penjualan Normal / Bulan (Porsi)
            </label>
            <input
              type="number"
              min={1}
              value={currentMonthlyQty}
              onChange={(e) => setCurrentMonthlyQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Percent className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">Analisis Dampak Promo</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Harga Promo</p>
              <p className="mt-1.5 text-xl font-bold font-mono text-slate-900 tabular-nums">
                {formatIDR(sim.promoPrice)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Normal {formatIDR(product.price)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Profit per Transaksi</p>
              <p
                className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
                  sim.promoMargin > 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatIDR(sim.promoMargin)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                Margin {sim.promoMarginPct.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Target Volume Break-Even</p>
              <p className="mt-1.5 text-xl font-bold font-mono text-slate-900 tabular-nums">
                {sim.breakEvenQty === Infinity ? 'Rugi' : `${sim.breakEvenQty} porsi`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {sim.extraVolumePct !== null
                  ? `Butuh naik +${sim.extraVolumePct}% volume`
                  : 'Promo di bawah HPP'}
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl border p-4 text-xs ${
              sim.promoMargin <= 0
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : sim.promoMarginPct < 25
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {sim.promoMargin <= 0 ? (
              <p>
                <strong>Peringatan Rugi:</strong> Skema promo ini membuat harga jual lebih rendah
                dari total HPP ({formatIDR(sim.effectiveHpp)}). Kurangi diskon atau ubah ke paket
                bundling dengan minuman bermargin tinggi.
              </p>
            ) : sim.promoMarginPct < 25 ? (
              <p>
                <strong>Margin Tipis ({sim.promoMarginPct.toFixed(1)}%):</strong> Cocok untuk promo
                akuisisi pelanggan baru jangka pendek, namun perlu menaikkan volume penjualan
                sebesar <strong>+{sim.extraVolumePct}%</strong> agar total profit bulanan tetap sama.
              </p>
            ) : (
              <p>
                <strong>Promo Sehat ({sim.promoMarginPct.toFixed(1)}% margin):</strong> Masih
                menghasilkan profit bersih <strong>{formatIDR(sim.promoMargin)}</strong> per paket.
                Aman dijalankan di kasir maupun aplikasi delivery.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. LAPORAN SHIFT (DETAIL)
 * ========================================================================== */
export function ShiftReportModule() {
  const { state, activeBranch, openShift, closeShift } = useBusiness();
  const [cashierName, setCashierName] = useState('Ammar Faisal');
  const [shiftName, setShiftName] = useState<'Pagi' | 'Siang' | 'Malam'>('Siang');
  const [openingCash, setOpeningCash] = useState(300000);
  const [actualCash, setActualCash] = useState<number>(0);
  const [closeNote, setCloseNote] = useState('');

  const branchShifts = state.shifts.filter((s) => s.branchId === activeBranch.id);
  const activeShift = branchShifts.find((s) => s.status === 'Aktif');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Laporan Shift (Detail)</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Kontrol buka/tutup laci kasir, selisih uang tunai, dan rekonsiliasi shift harian{' '}
          {activeBranch.name}.
        </p>
      </div>

      {/* Active Shift Control Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        {activeShift ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-700">Shift Sedang Berjalan</p>
                <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                  Shift {activeShift.shiftName} · Kasir {activeShift.cashier}
                </h2>
                <p className="text-xs text-slate-500">
                  Dibuka pada {formatDateTime(activeShift.openedAt)}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="text-xs text-slate-500">Ekspektasi Kas Laci</p>
                <p className="text-2xl font-bold text-slate-900">
                  {formatIDR(activeShift.expectedCash)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-slate-500">Modal Laci Awal</p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatIDR(activeShift.openingCash)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-slate-500">Penjualan Tunai</p>
                <p className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
                  {formatIDR(activeShift.cashSales)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-slate-500">Penjualan Non-Tunai</p>
                <p className="mt-1 font-mono text-base font-bold text-blue-700 tabular-nums">
                  {formatIDR(activeShift.nonCashSales)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-slate-500">Total Transaksi</p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {activeShift.transactionCount}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                closeShift(activeShift.id, actualCash || activeShift.expectedCash, closeNote);
                setActualCash(0);
                setCloseNote('');
              }}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-12 items-end text-xs"
            >
              <div className="sm:col-span-4">
                <label className="block font-medium text-slate-700 mb-1">
                  Hitung Fisik Uang Laci Aktual (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={actualCash || ''}
                  onChange={(e) => setActualCash(Number(e.target.value) || 0)}
                  placeholder={String(activeShift.expectedCash)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono tabular-nums"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block font-medium text-slate-700 mb-1">Catatan Tutup Shift</label>
                <input
                  type="text"
                  value={closeNote}
                  onChange={(e) => setCloseNote(e.target.value)}
                  placeholder="Contoh: Uang laci cocok, setor ke brankas"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800"
                >
                  Tutup Shift Sekarang
                </button>
              </div>
            </form>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              openShift(cashierName, shiftName, openingCash);
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end text-xs"
          >
            <div className="sm:col-span-4">
              <label className="block font-medium text-slate-700 mb-1">Nama Kasir</label>
              <input
                type="text"
                required
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-medium text-slate-700 mb-1">Shift</label>
              <select
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value as 'Pagi' | 'Siang' | 'Malam')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="Pagi">Pagi</option>
                <option value="Siang">Siang</option>
                <option value="Malam">Malam</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block font-medium text-slate-700 mb-1">Modal Laci Awal (Rp)</label>
              <input
                type="number"
                min={0}
                value={openingCash}
                onChange={(e) => setOpeningCash(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
              >
                Buka Shift
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Shift History Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Shift Kasir</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="px-5 py-3">Kasir & Shift</th>
                <th className="px-4 py-3 text-right">Modal Awal</th>
                <th className="px-4 py-3 text-right">Tunai</th>
                <th className="px-4 py-3 text-right">Non-Tunai</th>
                <th className="px-4 py-3 text-right">Aktual Laci</th>
                <th className="px-4 py-3 text-right">Selisih</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchShifts.map((sh) => {
                const diff =
                  sh.actualCash !== undefined ? sh.actualCash - sh.expectedCash : 0;
                return (
                  <tr key={sh.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {sh.cashier} · Shift {sh.shiftName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTime(sh.openedAt)}
                        {sh.notes ? ` · ${sh.notes}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {formatIDR(sh.openingCash)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                      {formatIDR(sh.cashSales)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-blue-700 tabular-nums">
                      {formatIDR(sh.nonCashSales)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">
                      {sh.actualCash !== undefined ? formatIDR(sh.actualCash) : '-'}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                        diff < 0
                          ? 'text-rose-600'
                          : diff > 0
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {sh.actualCash !== undefined ? formatIDR(diff) : '-'}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          sh.status === 'Aktif' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {sh.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
