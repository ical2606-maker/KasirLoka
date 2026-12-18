import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Compass,
  Copy,
  Database,
  FileJson,
  FileSpreadsheet,
  FileText,
  FileUp,
  Handshake,
  Landmark,
  Loader2,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  RotateCcw,
  Search,
  ShoppingCart,
  Store,
  Users,
  X,
} from 'lucide-react';
import { BusinessProvider, useBusiness } from './store/BusinessContext';
import { parseMentaiGooCsvFiles } from './utils/mentaiGooCsvParser';
import {
  ANTIGRAVITY_PROMPT_TEMPLATE,
  parseKasirLokaJsonBundle,
} from './utils/antigravityReportFormat';
import { ModuleId } from './types';
import { OverviewModule } from './modules/OverviewModule';
import { PosModule } from './modules/PosModule';
import { KitchenModule } from './modules/KitchenModule';
import { SalesRecapModule } from './modules/SalesRecapModule';
import { CustomersModule } from './modules/CustomersModule';
import { InventoryModule } from './modules/InventoryModule';
import { CashflowModule } from './modules/CashflowModule';
import { FinancialReportModule } from './modules/FinancialReportModule';
import { StaffManagementModule } from './modules/StaffManagementModule';
import {
  HppCalculatorModule,
  InvoiceGeneratorModule,
  PromoCalculatorModule,
  ShiftReportModule,
} from './modules/FnbToolsModules';
import { Modal } from './components/Modal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthOnboardingGate } from './components/AuthOnboardingGate';
import { StaffShell } from './components/StaffShell';
import { formatIDR } from './utils/format';

interface NavItem {
  id: ModuleId;
  label: string;
  section: 'ops' | 'finance' | 'tools';
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Beranda Bisnis',
    section: 'ops',
    icon: Compass,
    keywords: 'beranda home bep harian menu engineering jam ramai food cost waste',
  },
  {
    id: 'pos',
    label: 'Aplikasi Kasir (POS)',
    section: 'ops',
    icon: ShoppingCart,
    keywords: 'kasir pos transaksi jual order struk meja',
  },
  {
    id: 'kitchen',
    label: 'Layar Dapur & Meja',
    section: 'ops',
    icon: ChefHat,
    keywords: 'dapur kds antrean masak meja dine-in floor plan',
  },
  {
    id: 'inventory',
    label: 'Stok & Food Waste',
    section: 'ops',
    icon: Package,
    keywords: 'stok inventaris produk bahan baku setengah jadi restok produksi waste basi resep menu',
  },
  {
    id: 'team',
    label: 'Tim & Akun Karyawan',
    section: 'ops',
    icon: Users,
    keywords: 'tim karyawan staff kasir dapur produksi akun akses role preview',
  },
  {
    id: 'sales',
    label: 'Rekap Penjualan',
    section: 'finance',
    icon: FileSpreadsheet,
    keywords: 'rekap penjualan omzet riwayat invoice channel',
  },
  {
    id: 'cashflow',
    label: 'Cashflow Bisnis',
    section: 'finance',
    icon: Landmark,
    keywords: 'cashflow kas bank qris saldo modal hutang aset pengeluaran pemasukan',
  },
  {
    id: 'reports',
    label: 'Laporan Keuangan',
    section: 'finance',
    icon: BarChart3,
    keywords: 'laporan keuangan laba rugi neraca arus kas buku besar piutang pajak',
  },
  {
    id: 'customers',
    label: 'Mitra & Pelanggan',
    section: 'finance',
    icon: Handshake,
    keywords: 'pelanggan member loyalty tier supplier vendor',
  },
  {
    id: 'hpp',
    label: 'Kalkulator HPP Resep',
    section: 'tools',
    icon: Calculator,
    keywords: 'hpp modal resep harga jual gofood grabfood margin',
  },
  {
    id: 'promo',
    label: 'Simulasi Promo',
    section: 'tools',
    icon: Percent,
    keywords: 'promo diskon bundling bogo break even',
  },
  {
    id: 'invoice',
    label: 'Invoice Catering',
    section: 'tools',
    icon: FileText,
    keywords: 'invoice tagihan catering b2b cetak pdf',
  },
  {
    id: 'shift',
    label: 'Laporan Shift Kasir',
    section: 'tools',
    icon: Clock,
    keywords: 'shift kasir uang laci buka tutup selisih kas',
  },
];

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || 'KL').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

function DashboardShell() {
  const {
    user,
    authReady,
    cloudLoading,
    cloudBusy,
    onboardingCompleted,
    accountMode,
    staffPreviewMode,
    signOut,
    initializeEmptyBusiness,
    loadDemoData,
    importMentaiGooReports,
    importJsonReportBundle,
    state,
    activeBranch,
    setActiveBranch,
  } = useBusiness();

  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [freshOutletName, setFreshOutletName] = useState('');
  const [freshCapital, setFreshCapital] = useState('1000000');
  const [syncToast, setSyncToast] = useState<string | null>(null);
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const [jsonMode, setJsonMode] = useState<'merge' | 'replace'>('merge');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const [csvCashflowFile, setCsvCashflowFile] = useState<File | null>(null);
  const [csvStockFile, setCsvStockFile] = useState<File | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  const activeKitchenCount = useMemo(
    () =>
      state.kitchenTickets.filter(
        (t) => t.branchId === activeBranch.id && t.status !== 'selesai'
      ).length,
    [state.kitchenTickets, activeBranch.id]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    const matchedModules = NAV_ITEMS.filter(
      (n) => !q || n.label.toLowerCase().includes(q) || n.keywords.includes(q)
    );
    const matchedProducts = q
      ? state.products
          .filter(
            (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
          )
          .slice(0, 5)
      : [];
    const matchedCustomers = q
      ? state.customers
          .filter(
            (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];
    const matchedSales = q
      ? state.sales
          .filter(
            (s) =>
              s.invoiceNo.toLowerCase().includes(q) ||
              s.customerName.toLowerCase().includes(q)
          )
          .slice(0, 4)
      : [];
    return { matchedModules, matchedProducts, matchedCustomers, matchedSales };
  }, [commandQuery, state.products, state.customers, state.sales]);

  // Gate behind Google Sign-In & First-Time Onboarding
  if (!authReady || !user || cloudLoading || !onboardingCompleted || state.branches.length === 0) {
    return <AuthOnboardingGate />;
  }

  // Distinct Operational Staff UI (for invited Staff accounts or Owner's 1-click Preview)
  if (accountMode === 'staff' || staffPreviewMode) {
    return <StaffShell />;
  }

  const navigateTo = (id: ModuleId) => {
    setActiveModule(id);
    setMobileNavOpen(false);
    setCommandOpen(false);
    setCommandQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navGroups: { title: string; items: NavItem[] }[] = [
    { title: 'Operasional Outlet', items: NAV_ITEMS.filter((i) => i.section === 'ops') },
    { title: 'Keuangan & Mitra', items: NAV_ITEMS.filter((i) => i.section === 'finance') },
    { title: 'Alat Bisnis F&B', items: NAV_ITEMS.filter((i) => i.section === 'tools') },
  ];

  const handleResetToEmpty = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = freshOutletName.trim() || 'Outlet Utama';
    await initializeEmptyBusiness({
      name,
      address: '',
      initialCapital: Math.max(0, Number(freshCapital) || 0),
      dailyFixedCost: 300000,
      dailyRevenueTarget: 1000000,
      bankAccount: '',
    });
    setFreshOutletName('');
    setWorkspaceModalOpen(false);
  };

  const handleLoadDemo = async () => {
    await loadDemoData();
    setWorkspaceModalOpen(false);
  };

  const handleCopyAntigravityPrompt = async () => {
    try {
      await navigator.clipboard.writeText(ANTIGRAVITY_PROMPT_TEMPLATE);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 3500);
    } catch {
      const el = document.createElement('textarea');
      el.value = ANTIGRAVITY_PROMPT_TEMPLATE;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 3500);
    }
  };

  const handleImportJsonBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jsonFile) {
      setJsonError('Pilih file .json hasil konversi Antigravity terlebih dahulu.');
      return;
    }
    setJsonError(null);
    try {
      const rawText = await jsonFile.text();
      const bundle = parseKasirLokaJsonBundle(rawText, activeBranch.id);
      const result = await importJsonReportBundle(bundle, jsonMode);
      if (result) {
        setSyncToast(
          `Impor ${bundle.periodLabel} berhasil (${jsonMode === 'merge' ? 'Mode Gabung Multi-Bulan' : 'Mode Ganti'}): ${result.products} produk, ${result.sales} penjualan, ${result.cashflow} cashflow tersimpan.`
        );
        setJsonFile(null);
        setWorkspaceModalOpen(false);
        setTimeout(() => setSyncToast(null), 7000);
      }
    } catch (err) {
      setJsonError(
        err instanceof Error
          ? `Gagal membaca JSON: ${err.message}`
          : 'Format file JSON tidak sesuai standar KasirLoka.'
      );
    }
  };

  const handleImportCustomCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvCashflowFile || !csvStockFile) {
      setCsvError('Pilih kedua file CSV (Laporan Cashflow/Penjualan dan Manajemen Stok).');
      return;
    }
    setCsvError(null);
    try {
      const [cfText, stText] = await Promise.all([
        csvCashflowFile.text(),
        csvStockFile.text(),
      ]);
      const parsed = parseMentaiGooCsvFiles(cfText, stText);
      const synced = await importMentaiGooReports(parsed);
      if (synced) {
        setSyncToast(
          `Import CSV selesai: ${synced.summary.stockItemCount} item stok & omzet ${synced.summary.periodLabel} tersimpan di cloud.`
        );
        setCsvCashflowFile(null);
        setCsvStockFile(null);
        setWorkspaceModalOpen(false);
        setTimeout(() => setSyncToast(null), 6000);
      }
    } catch {
      setCsvError('Format file CSV tidak dikenali. Pastikan file berasal dari ekspor laporan Mentai Goo.');
    }
  };

  const renderSidebarLinks = (collapsed: boolean) => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-5">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-medium text-slate-400">
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  } ${collapsed ? 'justify-center px-2' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-white' : 'text-slate-400'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.id === 'kitchen' && activeKitchenCount > 0 && (
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        active ? 'text-blue-100' : 'text-amber-400'
                      }`}
                    >
                      {activeKitchenCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Authenticated Owner Profile Footer in Dark Sidebar */}
      <div className="mt-6 border-t border-slate-800 pt-3">
        <div
          className={`flex items-center gap-2 rounded-xl px-2 py-2 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
              {getInitials(user.displayName, user.email)}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {user.displayName || 'Pemilik Usaha'}
                </p>
                <p className="truncate text-[11px] text-slate-400">{activeBranch.name}</p>
              </div>
            )}
          </div>
          {!collapsed && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setWorkspaceModalOpen(true)}
                title="Kelola Data Workspace (Mulai Kosong / Muat Contoh)"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <Database className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                title="Keluar akun Google"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule);

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900 flex">
      {/* Desktop Deep Midnight Ink Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col bg-[#0F172A] text-slate-100 transition-all duration-200 shrink-0 sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[74px]' : 'w-[256px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect width="28" height="28" rx="8" fill="#2563EB" />
              <path
                d="M8.5 18.5L13.5 9.5L18.5 18.5M10.5 15.5H16.5"
                stroke="white"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="20" cy="9.5" r="2" fill="#FBBF24" />
            </svg>
            {!sidebarCollapsed && (
              <span className="font-display text-lg font-bold tracking-tight text-white">
                KasirLoka
              </span>
            )}
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Ciutkan sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>
        {sidebarCollapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Perluas sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}
        {renderSidebarLinks(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="flex h-full w-72 max-w-[85vw] flex-col bg-[#0F172A] text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <span className="font-display text-lg font-bold text-white">KasirLoka</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarLinks(false)}
          </aside>
        </div>
      )}

      {/* Right Column: Clean Top Bar + Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-sm lg:px-8">
          {/* Left: Mobile Menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="hidden sm:inline font-medium text-slate-400">KasirLoka</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {currentNav?.label || 'Beranda Bisnis'}
              </span>
            </div>
          </div>

          {/* Center: Global Search Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden md:flex flex-1 max-w-sm items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-400 transition-colors hover:border-slate-300 hover:bg-slate-100/70"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Cari fitur, menu, stok, atau invoice...</span>
            </span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
              ⌘K
            </kbd>
          </button>

          {/* Right: Outlet Switcher + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
              <Store className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <select
                value={activeBranch.id}
                onChange={(e) => setActiveBranch(e.target.value)}
                aria-label="Pilih outlet aktif"
                className="bg-transparent font-medium text-slate-800 focus:outline-none max-w-[170px] truncate"
              >
                {state.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setWorkspaceModalOpen(true)}
              title="Impor Laporan JSON (Antigravity) & Kelola Data"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileJson className="h-3.5 w-3.5 text-blue-600" />
              <span>Impor Laporan</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo(activeModule === 'pos' ? 'kitchen' : 'pos')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              {activeModule === 'pos' ? (
                <>
                  <ChefHat className="h-3.5 w-3.5" />
                  <span>Dapur ({activeKitchenCount})</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>Buka Kasir</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1360px] space-y-5">
            {syncToast && (
              <div className="no-print flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{syncToast}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSyncToast(null)}
                  className="text-emerald-600 hover:text-emerald-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {activeModule === 'overview' && <OverviewModule onNavigate={navigateTo} />}
            {activeModule === 'pos' && <PosModule />}
            {activeModule === 'kitchen' && <KitchenModule onNavigate={navigateTo} />}
            {activeModule === 'sales' && <SalesRecapModule onNavigate={navigateTo} />}
            {activeModule === 'customers' && <CustomersModule />}
            {activeModule === 'inventory' && <InventoryModule />}
            {activeModule === 'team' && <StaffManagementModule />}
            {activeModule === 'cashflow' && <CashflowModule />}
            {activeModule === 'reports' && <FinancialReportModule />}
            {activeModule === 'invoice' && <InvoiceGeneratorModule />}
            {activeModule === 'hpp' && <HppCalculatorModule />}
            {activeModule === 'promo' && <PromoCalculatorModule />}
            {activeModule === 'shift' && <ShiftReportModule />}
          </div>
        </main>
      </div>

      {/* Global Command Search Modal */}
      <Modal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        title="Pencarian Cepat KasirLoka"
        subtitle="Lompat ke modul, layar dapur, produk stok, pelanggan, atau nomor invoice."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={commandQuery}
              onChange={(e) => setCommandQuery(e.target.value)}
              placeholder="Ketik fitur (cth: dapur, BEP, HPP), menu, pelanggan, atau invoice..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="max-h-80 overflow-y-auto space-y-4 text-xs">
            {searchResults.matchedModules.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold text-slate-400">Modul & Fitur</p>
                <div className="space-y-1">
                  {searchResults.matchedModules.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => navigateTo(mod.id)}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                      >
                        <Icon className="h-4 w-4 text-blue-600" />
                        <span>{mod.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {searchResults.matchedProducts.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold text-slate-400">
                  Produk & Bahan Baku
                </p>
                <div className="space-y-1">
                  {searchResults.matchedProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => navigateTo('inventory')}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{p.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {p.sku} · {p.category}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {p.price > 0 ? formatIDR(p.price) : formatIDR(p.hpp)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchResults.matchedCustomers.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold text-slate-400">Pelanggan</p>
                <div className="space-y-1">
                  {searchResults.matchedCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigateTo('customers')}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <span className="font-mono text-slate-500">{c.phone}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchResults.matchedSales.length > 0 && (
              <div>
                <p className="px-2 pb-1.5 text-[11px] font-semibold text-slate-400">
                  Transaksi Penjualan
                </p>
                <div className="space-y-1">
                  {searchResults.matchedSales.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => navigateTo('sales')}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <div>
                        <p className="font-mono font-semibold text-slate-900">{tx.invoiceNo}</p>
                        <p className="text-[11px] text-slate-500">{tx.customerName}</p>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatIDR(tx.total)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Workspace Cloud Data & Multi-Month Report Importer Modal */}
      <Modal
        open={workspaceModalOpen}
        onClose={() => !cloudBusy && setWorkspaceModalOpen(false)}
        title="Kelola Data & Impor Laporan Multi-Bulan"
        subtitle={`Tersimpan otomatis di akun ${user.email}`}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4 text-xs max-h-[76vh] overflow-y-auto pr-1">
          {/* Option 1: Multi-Month JSON Importer + 1-Click Antigravity Prompt */}
          <form
            onSubmit={handleImportJsonBundle}
            className="rounded-xl border-2 border-blue-600 bg-blue-50/40 p-4 space-y-3.5"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-blue-700">
                <FileJson className="h-4 w-4" />
                <span>Impor Laporan JSON Multi-Bulan (Untuk Antigravity)</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Salin prompt & format JSON standar di bawah, berikan ke <strong>Antigravity</strong>{' '}
                bersama file laporan bulan lalu & bulan ini Anda, lalu unggah file <code>.json</code>{' '}
                hasilnya di sini.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyAntigravityPrompt()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
              >
                {promptCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Prompt & Format Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Prompt & Format JSON untuk Antigravity</span>
                  </>
                )}
              </button>
            </div>

            <details className="rounded-lg border border-blue-200 bg-white p-2.5">
              <summary className="cursor-pointer font-semibold text-slate-700">
                Lihat contoh format JSON standar KasirLoka
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[10px] leading-relaxed text-slate-200">
                {ANTIGRAVITY_PROMPT_TEMPLATE}
              </pre>
            </details>

            {jsonError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {jsonError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Pilih File Laporan (.json)</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => setJsonFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-100 file:px-2.5 file:py-1.5 file:font-semibold file:text-blue-700 hover:file:bg-blue-200"
                />
              </label>

              <div className="space-y-1">
                <span className="font-semibold text-slate-700">Mode Impor</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setJsonMode('merge')}
                    className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                      jsonMode === 'merge'
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    Gabungkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setJsonMode('replace')}
                    className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                      jsonMode === 'replace'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    Ganti Semua
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={cloudBusy || !jsonFile}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {cloudBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5" />
              )}
              <span>
                {jsonMode === 'merge'
                  ? 'Gabungkan Laporan JSON ke Cloud (Multi-Bulan)'
                  : 'Ganti Data & Impor Laporan JSON'}
              </span>
            </button>
          </form>

          {/* Option 2: Fresh Empty Business */}
          <form
            onSubmit={handleResetToEmpty}
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
          >
            <div>
              <p className="font-semibold text-slate-900">Mulai Usaha Baru dari Nol (Data Kosong)</p>
              <p className="mt-0.5 text-slate-500">
                Hapus data saat ini dan buat 1 outlet kosong bersih untuk memulai pencatatan dari awal.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={freshOutletName}
                onChange={(e) => setFreshOutletName(e.target.value)}
                placeholder="Nama Outlet Baru"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={freshCapital}
                onChange={(e) => setFreshCapital(e.target.value)}
                placeholder="Modal Awal Kas (Rp)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={cloudBusy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {cloudBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Reset & Buat Outlet Kosong</span>
            </button>
          </form>

          {/* Option 3: Compact CSV Upload & Demo Data */}
          <details className="rounded-xl border border-slate-200 p-4">
            <summary className="cursor-pointer font-semibold text-slate-700">
              Opsi Lainnya: Unggah CSV Manual atau Muat Data Contoh
            </summary>
            <div className="mt-3 space-y-3">
              <form onSubmit={handleImportCustomCsv} className="space-y-2.5">
                {csvError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-rose-700">{csvError}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">1. CSV Cashflow & Penjualan</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => setCsvCashflowFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-slate-700">2. CSV Manajemen Stok</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => setCsvStockFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-[11px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={cloudBusy || !csvCashflowFile || !csvStockFile}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Impor Pasangan CSV</span>
                </button>
              </form>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-slate-600">Ingin lihat data contoh bawaan?</span>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void handleLoadDemo()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Muat Data Contoh</span>
                </button>
              </div>
            </div>
          </details>
        </div>
      </Modal>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BusinessProvider>
        <DashboardShell />
      </BusinessProvider>
    </ErrorBoundary>
  );
}
