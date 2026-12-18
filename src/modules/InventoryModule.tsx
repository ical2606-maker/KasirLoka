import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ArrowRight,
  BookOpen,
  ChefHat,
  Download,
  Factory,
  Layers,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import {
  computeAvailablePortions,
  computeRecipeHpp,
  useBusiness,
} from '../store/BusinessContext';
import { AccountSource, Product, ProductType, RecipeIngredient, WasteLog } from '../types';
import { exportToCSV, formatIDR, formatNumber } from '../utils/format';
import { Modal } from '../components/Modal';

const STAGE_META: {
  id: ProductType;
  step: string;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'raw',
    step: '01',
    label: 'Bahan Baku',
    shortDesc: 'Murni bahan mentah & kemasan dari supplier',
    icon: Package,
  },
  {
    id: 'semi',
    step: '02',
    label: 'Setengah Jadi',
    shortDesc: 'Adonan & saus olahan resep bahan baku',
    icon: Layers,
  },
  {
    id: 'finished',
    step: '03',
    label: 'Produk Jadi',
    shortDesc: 'Hasil bungkus/batch (mis. 1 adonan = 40 pcs)',
    icon: Factory,
  },
  {
    id: 'menu',
    step: '04',
    label: 'Menu Jual (POS)',
    shortDesc: 'Daftar menu varian + resep auto-potong saat terjual',
    icon: UtensilsCrossed,
  },
];

export function InventoryModule() {
  const {
    state,
    activeBranch,
    upsertProduct,
    updateProductRecipe,
    deleteProduct,
    adjustStock,
    executeBatchProduction,
    recordWaste,
  } = useBusiness();

  const [activeTab, setActiveTab] = useState<ProductType>('menu');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'stock'>('updated');

  // Modals
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [recipeTarget, setRecipeTarget] = useState<Product | null>(null);
  const [batchTarget, setBatchTarget] = useState<Product | null>(null);
  const [isWasteModalOpen, setIsWasteModalOpen] = useState(false);

  // Add / Edit Product Form
  const [formSku, setFormSku] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Dimsum Varian');
  const [formType, setFormType] = useState<ProductType>('menu');
  const [formUnit, setFormUnit] = useState('porsi');
  const [formStock, setFormStock] = useState(0);
  const [formMinThreshold, setFormMinThreshold] = useState(10);
  const [formHpp, setFormHpp] = useState(12000);
  const [formPrice, setFormPrice] = useState(30000);
  const [formBatchYield, setFormBatchYield] = useState(1);

  // Recipe Builder Modal State
  const [draftRecipe, setDraftRecipe] = useState<RecipeIngredient[]>([]);
  const [draftYield, setDraftYield] = useState<number>(1);
  const [newIngId, setNewIngId] = useState<string>('');
  const [newIngQty, setNewIngQty] = useState<number>(1);

  // Batch Production Modal State
  const [batchCount, setBatchCount] = useState<number>(1);
  const [customYield, setCustomYield] = useState<number>(0);

  // Restock Form
  const [restockQty, setRestockQty] = useState(10);
  const [restockUnitCost, setRestockUnitCost] = useState(0);
  const [restockRecordCashflow, setRestockRecordCashflow] = useState(true);
  const [restockAccount, setRestockAccount] = useState<AccountSource>('Bank');
  const [restockNote, setRestockNote] = useState('');

  // Waste Form
  const [wasteProductId, setWasteProductId] = useState('');
  const [wasteQty, setWasteQty] = useState(1);
  const [wasteReason, setWasteReason] = useState<WasteLog['reason']>('Basi / Kedaluwarsa');
  const [wasteNote, setWasteNote] = useState('');

  const tabProducts = useMemo(
    () => state.products.filter((p) => p.type === activeTab),
    [state.products, activeTab]
  );

  const stageCounts = useMemo(
    () => ({
      raw: state.products.filter((p) => p.type === 'raw').length,
      semi: state.products.filter((p) => p.type === 'semi').length,
      finished: state.products.filter((p) => p.type === 'finished').length,
      menu: state.products.filter((p) => p.type === 'menu').length,
    }),
    [state.products]
  );

  const categories = useMemo(() => {
    const s = new Set(tabProducts.map((p) => p.category));
    return ['Semua', ...Array.from(s)];
  }, [tabProducts]);

  const kpis = useMemo(() => {
    const variants = tabProducts.length;
    if (activeTab === 'menu') {
      const withRecipe = tabProducts.filter((p) => p.recipe && p.recipe.length > 0).length;
      const avgMargin =
        tabProducts.length > 0
          ? tabProducts.reduce(
              (s, p) => s + (p.price > 0 ? ((p.price - p.hpp) / p.price) * 100 : 0),
              0
            ) / tabProducts.length
          : 0;
      const outOfStockMenus = tabProducts.filter((p) => {
        const avail = computeAvailablePortions(p, state.products);
        return avail !== null && avail <= 0;
      }).length;
      return {
        variants,
        secondLabel: 'Menu Punya Resep BOM',
        secondValue: `${withRecipe}/${variants}`,
        lowCount: tabProducts.filter((p) => {
          const avail = computeAvailablePortions(p, state.products);
          return avail !== null && avail > 0 && avail <= p.minThreshold;
        }).length,
        outCount: outOfStockMenus,
        fifthLabel: 'Rata-rata Margin Menu',
        fifthValue: `${avgMargin.toFixed(1)}%`,
      };
    }

    const totalUnits = tabProducts.reduce((s, p) => s + (p.stock ?? 0), 0);
    const lowCount = tabProducts.filter(
      (p) => p.stock !== null && p.stock > 0 && p.stock <= p.minThreshold
    ).length;
    const outCount = tabProducts.filter((p) => p.stock !== null && p.stock <= 0).length;
    const stockValue = tabProducts.reduce((s, p) => s + (p.stock ?? 0) * p.hpp, 0);
    return {
      variants,
      secondLabel: 'Total Stok Tersedia',
      secondValue: formatNumber(totalUnits),
      lowCount,
      outCount,
      fifthLabel: 'Nilai Stok (HPP)',
      fifthValue: formatIDR(stockValue),
    };
  }, [tabProducts, activeTab, state.products]);

  const filteredProducts = useMemo(() => {
    const list = tabProducts.filter((p) => {
      if (categoryFilter !== 'Semua' && p.category !== categoryFilter) return false;
      const effStock =
        p.type === 'menu' ? computeAvailablePortions(p, state.products) : p.stock;
      if (stockFilter === 'low') {
        if (effStock === null || effStock <= 0 || effStock > p.minThreshold) return false;
      } else if (stockFilter === 'out') {
        if (effStock === null || effStock > 0) return false;
      }
      const q = search.trim().toLowerCase();
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'stock') {
        const sa =
          a.type === 'menu' ? computeAvailablePortions(a, state.products) ?? 999999 : a.stock ?? 999999;
        const sb =
          b.type === 'menu' ? computeAvailablePortions(b, state.products) ?? 999999 : b.stock ?? 999999;
        return sa - sb;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [tabProducts, categoryFilter, stockFilter, search, sortBy, state.products]);

  const getEligibleIngredients = (targetType: ProductType): Product[] => {
    if (targetType === 'semi') {
      return state.products.filter((p) => p.type === 'raw');
    }
    if (targetType === 'finished') {
      return state.products.filter((p) => p.type === 'semi' || p.type === 'raw');
    }
    if (targetType === 'menu') {
      return state.products.filter(
        (p) => p.type === 'finished' || p.type === 'semi' || p.type === 'raw'
      );
    }
    return [];
  };

  const openRecipeModal = (product: Product) => {
    setRecipeTarget(product);
    setDraftRecipe(product.recipe ? [...product.recipe] : []);
    setDraftYield(product.batchYield && product.batchYield > 0 ? product.batchYield : 1);
    const eligible = getEligibleIngredients(product.type);
    setNewIngId(eligible[0]?.id || '');
    setNewIngQty(product.type === 'menu' ? 1 : 1);
  };

  const openBatchModal = (product: Product) => {
    setBatchTarget(product);
    setBatchCount(1);
    setCustomYield(product.batchYield && product.batchYield > 0 ? product.batchYield : 1);
  };

  const openAddModal = () => {
    setEditingProduct(null);
    const prefix =
      activeTab === 'menu'
        ? 'MN'
        : activeTab === 'finished'
        ? 'PJ'
        : activeTab === 'semi'
        ? 'SJ'
        : 'BB';
    setFormSku(`${prefix}-${Math.floor(100 + Math.random() * 900)}`);
    setFormName('');
    setFormCategory(
      activeTab === 'raw'
        ? 'Protein'
        : activeTab === 'semi'
        ? 'Adonan Kitchen'
        : activeTab === 'finished'
        ? 'Dimsum Base'
        : 'Dimsum Varian'
    );
    setFormType(activeTab);
    setFormUnit(
      activeTab === 'raw'
        ? 'kg'
        : activeTab === 'semi'
        ? 'batch'
        : activeTab === 'finished'
        ? 'pcs'
        : 'porsi'
    );
    setFormStock(activeTab === 'menu' ? 0 : 10);
    setFormMinThreshold(activeTab === 'finished' ? 20 : 5);
    setFormHpp(15000);
    setFormPrice(activeTab === 'menu' ? 32000 : 0);
    setFormBatchYield(activeTab === 'finished' ? 40 : 1);
    setIsAddOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormSku(p.sku);
    setFormName(p.name);
    setFormCategory(p.category);
    setFormType(p.type);
    setFormUnit(p.unit);
    setFormStock(p.stock ?? 0);
    setFormMinThreshold(p.minThreshold);
    setFormHpp(p.hpp);
    setFormPrice(p.price);
    setFormBatchYield(p.batchYield ?? 1);
    setIsAddOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    upsertProduct({
      id: editingProduct?.id,
      sku: formSku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      name: formName.trim(),
      category: formCategory.trim() || 'Umum',
      type: formType,
      unit: formUnit.trim() || 'pcs',
      stock: formType === 'menu' ? null : Math.max(0, formStock),
      minThreshold: Math.max(0, formMinThreshold),
      hpp: Math.max(0, formHpp),
      price: formType === 'menu' ? Math.max(0, formPrice) : 0,
      batchYield:
        formType === 'finished' || formType === 'semi' ? Math.max(1, formBatchYield) : undefined,
      recipe: editingProduct?.recipe,
      branchId: activeBranch.id,
    });
    setIsAddOpen(false);
  };

  const handleAddRecipeIngredient = () => {
    if (!newIngId || newIngQty <= 0) return;
    setDraftRecipe((prev) => {
      const exists = prev.find((i) => i.productId === newIngId);
      if (exists) {
        return prev.map((i) =>
          i.productId === newIngId ? { ...i, qty: Number((i.qty + newIngQty).toFixed(3)) } : i
        );
      }
      return [...prev, { productId: newIngId, qty: newIngQty }];
    });
  };

  const handleSaveRecipe = () => {
    if (!recipeTarget) return;
    updateProductRecipe(
      recipeTarget.id,
      draftRecipe,
      recipeTarget.type === 'finished' || recipeTarget.type === 'semi' ? draftYield : undefined
    );
    setRecipeTarget(null);
  };

  const handleRunBatchProduction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchTarget || batchCount <= 0) return;
    executeBatchProduction(batchTarget.id, batchCount, customYield > 0 ? customYield : undefined);
    setBatchTarget(null);
  };

  const openRestockModal = (p: Product) => {
    setRestockProduct(p);
    setRestockQty(10);
    setRestockUnitCost(p.hpp);
    setRestockRecordCashflow(true);
    setRestockAccount('Bank');
    setRestockNote('');
  };

  const handleRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockProduct || restockQty <= 0) return;
    adjustStock(
      restockProduct.id,
      restockQty,
      restockRecordCashflow
        ? { unitCost: restockUnitCost, account: restockAccount, note: restockNote }
        : undefined
    );
    setRestockProduct(null);
  };

  const handleExport = () => {
    exportToCSV(
      `stok-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Nama', 'Kategori', 'Tipe', 'Stok', 'Satuan', 'HPP', 'Harga Jual', 'Jumlah Resep'],
      filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.type,
        p.type === 'menu' ? computeAvailablePortions(p, state.products) ?? '∞' : p.stock ?? 0,
        p.unit,
        p.hpp,
        p.price,
        p.recipe?.length ?? 0,
      ])
    );
  };

  const currentStageMeta = STAGE_META.find((s) => s.id === activeTab)!;
  const draftAutoHpp = recipeTarget
    ? computeRecipeHpp(
        draftRecipe,
        recipeTarget.type === 'finished' || recipeTarget.type === 'semi' ? draftYield : 1,
        state.products
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manajemen Stok, Produksi & Resep Menu
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Alur 4 tahap terintegrasi: Bahan Baku → Setengah Jadi (Adonan) → Produk Jadi (Batch/pcs) → Menu Jual POS.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const firstStocked = state.products.find((p) => p.type !== 'menu');
              setWasteProductId(firstStocked?.id || '');
              setWasteQty(1);
              setWasteNote('');
              setIsWasteModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Catat Waste
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah {currentStageMeta.label}
          </button>
        </div>
      </div>

      {/* 4-Stage Interactive F&B Production Pipeline Switcher */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STAGE_META.map((stage, idx) => {
          const Icon = stage.icon;
          const active = activeTab === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                setActiveTab(stage.id);
                setCategoryFilter('Semua');
                setStockFilter('all');
              }}
              className={`relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                active
                  ? 'border-blue-600 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-900 hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    active ? 'text-blue-300' : 'text-slate-400'
                  }`}
                >
                  Tahap {stage.step}
                </span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      active ? 'text-white' : 'text-slate-700'
                    }`}
                  >
                    {stageCounts[stage.id]} item
                  </span>
                  {idx < STAGE_META.length - 1 && (
                    <ArrowRight
                      className={`hidden lg:block h-3.5 w-3.5 ${
                        active ? 'text-blue-400' : 'text-slate-300'
                      }`}
                    />
                  )}
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-400' : 'text-blue-600'}`} />
                <span className="text-sm font-bold">{stage.label}</span>
              </div>
              <p
                className={`mt-1 text-[11px] leading-relaxed ${
                  active ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {stage.shortDesc}
              </p>
            </button>
          );
        })}
      </div>

      {/* 5 Contextual KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total {currentStageMeta.label}</p>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {kpis.variants}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{kpis.secondLabel}</p>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {kpis.secondValue}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            stockFilter === 'low'
              ? 'border-amber-400 bg-amber-50/50'
              : 'border-slate-200 bg-white hover:border-amber-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Stok Menipis</p>
          <p className="mt-2 text-2xl font-bold font-mono text-amber-600 tabular-nums">
            {kpis.lowCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {stockFilter === 'low' ? 'Filter aktif' : 'Klik untuk filter'}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setStockFilter(stockFilter === 'out' ? 'all' : 'out')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            stockFilter === 'out'
              ? 'border-rose-400 bg-rose-50/50'
              : 'border-slate-200 bg-white hover:border-rose-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Stok Habis</p>
          <p className="mt-2 text-2xl font-bold font-mono text-rose-600 tabular-nums">
            {kpis.outCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {stockFilter === 'out' ? 'Filter aktif' : 'Klik untuk filter'}
          </p>
        </button>
        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{kpis.fifthLabel}</p>
          <p className="mt-2 text-2xl font-bold font-mono text-blue-700 tabular-nums">
            {kpis.fifthValue}
          </p>
        </div>
      </div>

      {/* Main Inventory & Recipe Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <ArrowDownUp className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'updated' | 'name' | 'stock')}
                className="bg-transparent font-medium text-slate-700 focus:outline-none"
              >
                <option value="updated">Terbaru diubah</option>
                <option value="name">Nama A–Z</option>
                <option value="stock">Stok terendah</option>
              </select>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  Kategori: {cat}
                </option>
              ))}
            </select>

            {stockFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStockFilter('all')}
                className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200"
              >
                Reset Filter Stok
              </button>
            )}
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Cari ${currentStageMeta.label.toLowerCase()} atau SKU...`}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Table Content tailored per stage */}
        <div className="overflow-x-auto">
          {filteredProducts.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Package className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                Belum ada data di tab {currentStageMeta.label}
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                + Tambah {currentStageMeta.label}
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-3">Item & SKU</th>
                  {activeTab !== 'raw' && <th className="px-4 py-3">Komposisi Resep (Auto-Potong)</th>}
                  {activeTab === 'semi' || activeTab === 'finished' ? (
                    <th className="px-4 py-3 text-right">Hasil / Batch</th>
                  ) : null}
                  <th className="px-4 py-3 text-right">
                    {activeTab === 'menu' ? 'Est. Porsi Siap' : 'Stok Saat Ini'}
                  </th>
                  <th className="px-4 py-3 text-right">HPP / Unit</th>
                  {activeTab === 'menu' && <th className="px-4 py-3 text-right">Harga Jual</th>}
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const availMenuPortions =
                    p.type === 'menu' ? computeAvailablePortions(p, state.products) : p.stock;
                  const status =
                    availMenuPortions === null
                      ? 'Siap'
                      : availMenuPortions <= 0
                      ? 'Habis'
                      : availMenuPortions <= p.minThreshold
                      ? 'Menipis'
                      : 'Aman';
                  const marginPct =
                    p.price > 0 ? Math.round(((p.price - p.hpp) / p.price) * 100) : 0;

                  const recipePreview = (p.recipe || [])
                    .map((ing) => {
                      const ref = state.products.find((x) => x.id === ing.productId);
                      return ref ? `${ing.qty} ${ref.unit} ${ref.name}` : null;
                    })
                    .filter(Boolean);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-mono">{p.sku}</span> · {p.category} · {p.unit}
                        </p>
                      </td>

                      {activeTab !== 'raw' && (
                        <td className="px-4 py-3.5 max-w-[290px]">
                          {recipePreview.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => openRecipeModal(p)}
                              className="text-amber-600 font-medium hover:underline"
                            >
                              + Belum ada resep (atur sekarang)
                            </button>
                          ) : (
                            <div className="space-y-0.5">
                              <p className="text-[11px] text-slate-700 line-clamp-2">
                                {recipePreview.join(' · ')}
                              </p>
                              <p className="text-[10px] font-medium text-blue-700">
                                {recipePreview.length} komponen resep terhubung
                              </p>
                            </div>
                          )}
                        </td>
                      )}

                      {(activeTab === 'semi' || activeTab === 'finished') && (
                        <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          1 batch = <span className="font-semibold text-slate-900">{p.batchYield ?? 1} {p.unit}</span>
                        </td>
                      )}

                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {availMenuPortions === null
                          ? '∞'
                          : `${Number(availMenuPortions.toFixed(2))} ${p.unit}`}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatIDR(p.hpp)}
                      </td>

                      {activeTab === 'menu' && (
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{formatIDR(p.price)}</p>
                          <p className="text-[11px] text-emerald-700">Margin {marginPct}%</p>
                        </td>
                      )}

                      <td className="px-4 py-3.5 whitespace-nowrap font-semibold">
                        <span
                          className={
                            status === 'Aman' || status === 'Siap'
                              ? 'text-emerald-700'
                              : status === 'Menipis'
                              ? 'text-amber-600'
                              : 'text-rose-600'
                          }
                        >
                          {status}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {activeTab === 'raw' && (
                            <button
                              type="button"
                              onClick={() => openRestockModal(p)}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <ShoppingCart className="h-3 w-3" />
                              Restok
                            </button>
                          )}

                          {(activeTab === 'semi' || activeTab === 'finished') && (
                            <button
                              type="button"
                              onClick={() => openBatchModal(p)}
                              className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                            >
                              <ChefHat className="h-3 w-3" />
                              {activeTab === 'semi' ? 'Olah Batch' : 'Produksi Batch'}
                            </button>
                          )}

                          {activeTab !== 'raw' && (
                            <button
                              type="button"
                              onClick={() => openRecipeModal(p)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <BookOpen className="h-3 w-3 text-blue-600" />
                              Resep
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteProduct(p.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-rose-500 hover:bg-rose-50"
                            title="Hapus item"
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

      {/* ====================================================================
       * MODAL 1: KELOLA RESEP & HASIL BATCH (BOM BUILDER)
       * ================================================================== */}
      <Modal
        open={Boolean(recipeTarget)}
        onClose={() => setRecipeTarget(null)}
        title={recipeTarget ? `Resep & Komposisi · ${recipeTarget.name}` : ''}
        subtitle={
          recipeTarget?.type === 'menu'
            ? 'Setiap porsi terjual di POS akan otomatis memotong seluruh komponen di bawah ini.'
            : recipeTarget?.type === 'finished'
            ? 'Tentukan pemakaian Setengah Jadi / Bahan Baku dan berapa pcs Produk Jadi per 1 batch.'
            : 'Tentukan komposisi Bahan Baku untuk membuat 1 batch olahan Setengah Jadi.'
        }
        maxWidthClass="max-w-2xl"
      >
        {recipeTarget && (
          <div className="space-y-5 text-xs">
            {/* Batch Yield Setting for Semi & Finished */}
            {(recipeTarget.type === 'semi' || recipeTarget.type === 'finished') && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Hasil per 1 Batch / Adonan ({recipeTarget.unit})
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    value={draftYield}
                    onChange={(e) => setDraftYield(Math.max(0.1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono font-semibold tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Contoh: 1 batch adonan dimsum menghasilkan 40 pcs dimsum siap kukus.
                  </p>
                </div>
                <div className="flex flex-col justify-center rounded-lg border border-slate-200 bg-white px-4 py-3">
                  <span className="text-[11px] text-slate-500">HPP Otomatis per 1 {recipeTarget.unit}</span>
                  <span className="mt-1 font-mono text-xl font-bold text-blue-700 tabular-nums">
                    {formatIDR(draftAutoHpp)}
                  </span>
                </div>
              </div>
            )}

            {/* Add Ingredient Row */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <p className="font-semibold text-slate-800">Tambah Bahan / Komponen ke Resep</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <select
                  value={newIngId}
                  onChange={(e) => setNewIngId(e.target.value)}
                  className="sm:col-span-7 rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium"
                >
                  {getEligibleIngredients(recipeTarget.type).map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.type === 'finished' ? 'Produk Jadi' : p.type === 'semi' ? 'Setengah Jadi' : 'Bahan Baku'}]{' '}
                      {p.name} ({formatIDR(p.hpp)}/{p.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.001}
                  step="any"
                  value={newIngQty}
                  onChange={(e) => setNewIngQty(Number(e.target.value) || 0)}
                  placeholder="Takaran"
                  className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddRecipeIngredient}
                  className="sm:col-span-2 rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white hover:bg-blue-600"
                >
                  + Tambah
                </button>
              </div>
            </div>

            {/* Current Recipe List */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              {draftRecipe.length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  Belum ada komponen resep. Tambahkan bahan di atas agar stok otomatis terpotong.
                </div>
              ) : (
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                      <th className="px-4 py-2.5">Komponen</th>
                      <th className="px-3 py-2.5 text-right">Takaran</th>
                      <th className="px-3 py-2.5 text-right">Biaya Resep</th>
                      <th className="px-3 py-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draftRecipe.map((ing) => {
                      const ref = state.products.find((p) => p.id === ing.productId);
                      if (!ref) return null;
                      const lineCost = Math.round(ref.hpp * ing.qty);
                      return (
                        <tr key={ing.productId}>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-slate-900">{ref.name}</p>
                            <p className="text-[11px] text-slate-500">
                              Stok: {ref.stock ?? 0} {ref.unit} · {formatIDR(ref.hpp)}/{ref.unit}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0.001}
                                step="any"
                                value={ing.qty}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setDraftRecipe((prev) =>
                                    prev.map((x) =>
                                      x.productId === ing.productId ? { ...x, qty: val } : x
                                    )
                                  );
                                }}
                                className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right font-mono tabular-nums"
                              />
                              <span className="text-slate-500">{ref.unit}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatIDR(lineCost)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftRecipe((prev) =>
                                  prev.filter((x) => x.productId !== ing.productId)
                                )
                              }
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
              )}
            </div>

            {/* Footer Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="text-xs">
                <span className="text-slate-500">Estimasi HPP Otomatis: </span>
                <span className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                  {formatIDR(draftAutoHpp)} / {recipeTarget.unit}
                </span>
                {recipeTarget.type === 'menu' && recipeTarget.price > 0 && (
                  <span className="ml-2 text-emerald-700 font-semibold">
                    (Margin {Math.round(((recipeTarget.price - draftAutoHpp) / recipeTarget.price) * 100)}%)
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecipeTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveRecipe}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
                >
                  Simpan Resep & Update HPP
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ====================================================================
       * MODAL 2: PRODUKSI / OLAH BATCH (AUTO-DEDUCT UPSTREAM!)
       * ================================================================== */}
      <Modal
        open={Boolean(batchTarget)}
        onClose={() => setBatchTarget(null)}
        title={
          batchTarget
            ? `${batchTarget.type === 'semi' ? 'Olah Adonan / Base' : 'Produksi Batch'} · ${batchTarget.name}`
            : ''
        }
        subtitle="Bahan resep akan terpotong otomatis dan hasil produksi langsung masuk ke stok."
      >
        {batchTarget && (
          <form onSubmit={handleRunBatchProduction} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Jumlah Batch Diproduksi
                </label>
                <input
                  type="number"
                  min={0.5}
                  step="any"
                  required
                  value={batchCount}
                  onChange={(e) => {
                    const b = Math.max(0.1, Number(e.target.value) || 1);
                    setBatchCount(b);
                    setCustomYield(Number((b * (batchTarget.batchYield ?? 1)).toFixed(2)));
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Total Hasil Aktual ({batchTarget.unit})
                </label>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  required
                  value={customYield}
                  onChange={(e) => setCustomYield(Math.max(0.1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono font-semibold text-blue-700 tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <p className="font-semibold text-slate-800">
                Stok yang Akan Terpotong Otomatis:
              </p>
              {!batchTarget.recipe || batchTarget.recipe.length === 0 ? (
                <p className="text-amber-700">
                  Item ini belum memiliki resep. Stok akan bertambah tanpa memotong bahan baku.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {batchTarget.recipe.map((ing) => {
                    const ref = state.products.find((p) => p.id === ing.productId);
                    if (!ref) return null;
                    const needed = Number((ing.qty * batchCount).toFixed(3));
                    const short = ref.stock !== null && ref.stock < needed;
                    return (
                      <div
                        key={ing.productId}
                        className="flex items-center justify-between border-b border-slate-200/70 pb-1.5 last:border-0 last:pb-0"
                      >
                        <span className="font-medium text-slate-800">{ref.name}</span>
                        <span
                          className={`font-mono tabular-nums ${
                            short ? 'font-semibold text-rose-600' : 'text-slate-600'
                          }`}
                        >
                          -{needed} {ref.unit} (sisa saat ini: {ref.stock ?? 0})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBatchTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
              >
                Konfirmasi Produksi (+{customYield} {batchTarget.unit})
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ====================================================================
       * MODAL 3: TAMBAH / EDIT ITEM
       * ================================================================== */}
      <Modal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title={editingProduct ? `Edit ${editingProduct.name}` : `Tambah ${currentStageMeta.label}`}
        subtitle="Setelah tersimpan, atur komposisi resepnya lewat tombol Resep."
      >
        <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kode SKU</label>
              <input
                type="text"
                required
                value={formSku}
                onChange={(e) => setFormSku(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kelompok Tab</label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as ProductType)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="raw">01. Bahan Baku</option>
                <option value="semi">02. Setengah Jadi (Adonan/Saus)</option>
                <option value="finished">03. Produk Jadi (Hasil Batch/pcs)</option>
                <option value="menu">04. Menu Jual (POS)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Nama Item</label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder={
                formType === 'menu'
                  ? 'Contoh: Dimsum Keju Lumer Isi 6'
                  : formType === 'finished'
                  ? 'Contoh: Dimsum Ayam Udang (Siap Kukus)'
                  : formType === 'semi'
                  ? 'Contoh: Adonan Dimsum Ayam Udang'
                  : 'Contoh: Daging Ayam Giling Fresh'
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kategori</label>
              <input
                type="text"
                required
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Satuan</label>
              <input
                type="text"
                required
                value={formUnit}
                onChange={(e) => setFormUnit(e.target.value)}
                placeholder="kg / liter / batch / pcs / porsi"
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                {formType === 'raw' ? 'Harga Beli / Unit (Rp)' : 'HPP Estimasi (otomatis jika ada resep)'}
              </label>
              <input
                type="number"
                min={0}
                required
                value={formHpp}
                onChange={(e) => setFormHpp(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            {formType === 'menu' ? (
              <div>
                <label className="block font-medium text-slate-700 mb-1">Harga Jual POS (Rp)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={formPrice}
                  onChange={(e) => setFormPrice(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
                />
              </div>
            ) : formType === 'semi' || formType === 'finished' ? (
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Hasil per 1 Batch ({formUnit})
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={formBatchYield}
                  onChange={(e) => setFormBatchYield(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
                />
              </div>
            ) : null}
          </div>

          {formType !== 'menu' && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Stok Saat Ini</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={formStock}
                  onChange={(e) => setFormStock(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Ambang Batas Menipis</label>
                <input
                  type="number"
                  min={0}
                  value={formMinThreshold}
                  onChange={(e) => setFormMinThreshold(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
            >
              Simpan Item
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 4: RESTOK BAHAN BAKU */}
      <Modal
        open={Boolean(restockProduct)}
        onClose={() => setRestockProduct(null)}
        title={restockProduct ? `Restok Bahan Baku · ${restockProduct.name}` : ''}
        subtitle="Tambah stok bahan baku dan opsional catat pembelian langsung ke Cashflow Bisnis."
      >
        {restockProduct && (
          <form onSubmit={handleRestock} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Jumlah Masuk ({restockProduct.unit})
                </label>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(Math.max(0.1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Harga Beli / Unit (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={restockUnitCost}
                  onChange={(e) => setRestockUnitCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restockRecordCashflow}
                  onChange={(e) => setRestockRecordCashflow(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>
                  Catat sebagai pengeluaran Cashflow ({formatIDR(restockQty * restockUnitCost)})
                </span>
              </label>

              {restockRecordCashflow && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Sumber Dana</label>
                    <select
                      value={restockAccount}
                      onChange={(e) => setRestockAccount(e.target.value as AccountSource)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      <option value="Bank">Bank / Transfer</option>
                      <option value="Tunai">Kas Tunai</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Catatan Supplier</label>
                    <input
                      type="text"
                      value={restockNote}
                      onChange={(e) => setRestockNote(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRestockProduct(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700"
              >
                Simpan Restok
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL 5: FOOD WASTE */}
      <Modal
        open={isWasteModalOpen}
        onClose={() => setIsWasteModalOpen(false)}
        title="Catat Food Waste / Bahan Rusak"
        subtitle="Otomatis memotong stok dan menghitung nilai kerugian HPP di Beranda Bisnis."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!wasteProductId || wasteQty <= 0) return;
            recordWaste({
              productId: wasteProductId,
              qty: wasteQty,
              reason: wasteReason,
              note: wasteNote.trim() || undefined,
            });
            setIsWasteModalOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">Pilih Produk / Bahan</label>
            <select
              value={wasteProductId}
              onChange={(e) => setWasteProductId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {state.products
                .filter((p) => p.type !== 'menu')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — HPP {formatIDR(p.hpp)}/{p.unit}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Jumlah Terbuang</label>
              <input
                type="number"
                min={0.1}
                step="any"
                value={wasteQty}
                onChange={(e) => setWasteQty(Math.max(0.1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Penyebab</label>
              <select
                value={wasteReason}
                onChange={(e) => setWasteReason(e.target.value as WasteLog['reason'])}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="Basi / Kedaluwarsa">Basi / Kedaluwarsa</option>
                <option value="Salah Masak">Salah Masak</option>
                <option value="Tumpah / Rusak">Tumpah / Rusak</option>
                <option value="Sisa Tutup Toko">Sisa Tutup Toko</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Catatan Kejadian</label>
            <input
              type="text"
              value={wasteNote}
              onChange={(e) => setWasteNote(e.target.value)}
              placeholder="Contoh: Dimsum kukus sisa tutup toko"
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsWasteModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700"
            >
              Simpan Catatan Waste
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
