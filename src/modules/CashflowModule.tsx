import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CreditCard,
  Download,
  Landmark,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useBusiness } from '../store/BusinessContext';
import { AccountSource } from '../types';
import { exportToCSV, formatIDR, formatShortDate } from '../utils/format';
import { Modal } from '../components/Modal';

const PIE_COLORS = ['#059669', '#2563eb', '#d97706', '#e11d48', '#7c3aed', '#0891b2'];

export function CashflowModule() {
  const {
    state,
    activeBranch,
    setActiveBranch,
    addBranch,
    updateBranchCapital,
    addCashflow,
    deleteCashflow,
    transferBetweenAccounts,
    addDebt,
    payDebt,
    addAsset,
  } = useBusiness();

  const [accountFilter, setAccountFilter] = useState<'Semua' | AccountSource>('Semua');
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isCapitalOpen, setIsCapitalOpen] = useState(false);
  const [isDebtOpen, setIsDebtOpen] = useState(false);
  const [isAssetOpen, setIsAssetOpen] = useState(false);
  const [isBranchOpen, setIsBranchOpen] = useState(false);

  // Add Tx Form
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCategory, setTxCategory] = useState('Bahan Baku');
  const [txDesc, setTxDesc] = useState('');
  const [txAccount, setTxAccount] = useState<AccountSource>('Bank');
  const [txAmount, setTxAmount] = useState(150000);
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));

  // Transfer / Withdraw Form
  const [transferFrom, setTransferFrom] = useState<AccountSource>('Gateway');
  const [transferTo, setTransferTo] = useState<AccountSource>('Bank');
  const [transferAmount, setTransferAmount] = useState(0);
  const [transferNote, setTransferNote] = useState('');

  // Capital Form
  const [capitalInput, setCapitalInput] = useState(activeBranch.initialCapital);

  // Branch Form
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchBank, setBranchBank] = useState('BCA ••••••1029');
  const [branchCap, setBranchCap] = useState(1000000);

  // Debt Form
  const [debtCreditor, setDebtCreditor] = useState('');
  const [debtDesc, setDebtDesc] = useState('');
  const [debtAmount, setDebtAmount] = useState(250000);
  const [debtDue, setDebtDue] = useState('2026-12-30');

  // Asset Form
  const [assetName, setAssetName] = useState('');
  const [assetCat, setAssetCat] = useState('Peralatan Kitchen');
  const [assetVal, setAssetVal] = useState(2500000);

  const branchEntries = useMemo(
    () => state.cashflow.filter((c) => c.branchId === activeBranch.id),
    [state.cashflow, activeBranch.id]
  );

  // Calculate balances per account
  const balances = useMemo(() => {
    let tunai = activeBranch.initialCapital * 0.4;
    let bank = activeBranch.initialCapital * 0.6;
    let gateway = 0;
    let totalIncome = 0;
    let totalExpense = 0;

    branchEntries.forEach((c) => {
      if (c.type === 'income') {
        totalIncome += c.amount;
        if (c.account === 'Tunai') tunai += c.amount;
        else if (c.account === 'Bank') bank += c.amount;
        else if (c.account === 'Gateway') gateway += c.amount;
      } else if (c.type === 'expense') {
        totalExpense += c.amount;
        if (c.account === 'Tunai') tunai -= c.amount;
        else if (c.account === 'Bank') bank -= c.amount;
        else if (c.account === 'Gateway') gateway -= c.amount;
      } else if (c.type === 'transfer' && c.toAccount) {
        if (c.account === 'Tunai') tunai -= c.amount;
        else if (c.account === 'Bank') bank -= c.amount;
        else if (c.account === 'Gateway') gateway -= c.amount;

        if (c.toAccount === 'Tunai') tunai += c.amount;
        else if (c.toAccount === 'Bank') bank += c.amount;
        else if (c.toAccount === 'Gateway') gateway += c.amount;
      }
    });

    return {
      tunai,
      bank,
      gateway,
      totalIncome,
      totalExpense,
      totalNow: tunai + bank + gateway,
    };
  }, [branchEntries, activeBranch.initialCapital]);

  const filteredEntries = useMemo(() => {
    return branchEntries.filter((c) => {
      if (accountFilter === 'Semua') return true;
      return c.account === accountFilter || c.toAccount === accountFilter;
    });
  }, [branchEntries, accountFilter]);

  // Daily trend chart data
  const dailyTrend = useMemo(() => {
    const byDate: Record<string, { date: string; pemasukan: number; pengeluaran: number }> = {};
    branchEntries.forEach((c) => {
      if (c.type === 'transfer') return;
      if (!byDate[c.date]) {
        byDate[c.date] = { date: c.date.slice(5), pemasukan: 0, pengeluaran: 0 };
      }
      if (c.type === 'income') byDate[c.date].pemasukan += c.amount;
      if (c.type === 'expense') byDate[c.date].pengeluaran += c.amount;
    });
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [branchEntries]);

  // Expense category breakdown
  const expenseCategories = useMemo(() => {
    const map: Record<string, number> = {};
    branchEntries
      .filter((c) => c.type === 'expense')
      .forEach((c) => {
        map[c.category] = (map[c.category] || 0) + c.amount;
      });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [branchEntries]);

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txDesc.trim() || txAmount <= 0) return;
    addCashflow({
      date: txDate,
      branchId: activeBranch.id,
      type: txType,
      category: txCategory,
      description: txDesc.trim(),
      account: txAccount,
      amount: txAmount,
    });
    setTxDesc('');
    setIsAddTxOpen(false);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (transferAmount <= 0 || transferFrom === transferTo) return;
    transferBetweenAccounts(transferFrom, transferTo, transferAmount, transferNote);
    setTransferAmount(0);
    setTransferNote('');
    setIsTransferOpen(false);
  };

  const openWithdrawGateway = () => {
    setTransferFrom('Gateway');
    setTransferTo('Bank');
    setTransferAmount(Math.max(0, Math.round(balances.gateway)));
    setTransferNote(`Pencairan saldo QRIS ke ${activeBranch.bankAccount}`);
    setIsTransferOpen(true);
  };

  const handleExport = () => {
    exportToCSV(
      `cashflow-${activeBranch.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Tanggal', 'Tipe', 'Kategori', 'Deskripsi', 'Akun', 'Nominal'],
      filteredEntries.map((c) => [c.date, c.type, c.category, c.description, c.account, c.amount])
    );
  };

  const activeDebts = state.debts.filter((d) => d.status === 'Belum Lunas');

  return (
    <div className="space-y-6">
      {/* Worksheet Cabang Selector Bar matching reference */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
            <Building2 className="h-4 w-4 text-emerald-600" />
            <span>Worksheet Cabang:</span>
          </div>
          <select
            value={activeBranch.id}
            onChange={(e) => setActiveBranch(e.target.value)}
            className="flex-1 max-w-md rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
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
          onClick={() => setIsBranchOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Cabang
        </button>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard Keuangan</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Menampilkan arus kas & saldo untuk {activeBranch.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => setIsAddTxOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Catat Transaksi
          </button>
        </div>
      </div>

      {/* Sumber Akun & Action Toolbar matching reference */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-500 mr-1">Sumber Akun:</span>
          {(
            [
              { id: 'Semua', label: 'Semua' },
              { id: 'Tunai', label: 'Tunai' },
              { id: 'Bank', label: 'Bank / Transfer' },
              { id: 'Gateway', label: 'Payment Gateway' },
            ] as { id: 'Semua' | AccountSource; label: string }[]
          ).map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setAccountFilter(acc.id)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                accountFilter === acc.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {acc.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setTransferFrom('Tunai');
              setTransferTo('Bank');
              setTransferAmount(0);
              setTransferNote('');
              setIsTransferOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-violet-600" />
            Transfer Antar Akun
          </button>
          <button
            type="button"
            onClick={() => setIsDebtOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Kelola Hutang ({activeDebts.length})
          </button>
          <button
            type="button"
            onClick={() => setIsAssetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Aset Tetap ({state.assets.length})
          </button>
        </div>
      </div>

      {/* Payment Gateway (QRIS & VA) Strip matching reference */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Payment Gateway (QRIS & VA){' '}
              <span className="ml-1.5 text-xs font-medium text-emerald-700">· Sub-Merchant Aktif</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Saldo Siap Cair:{' '}
              <span className="font-mono font-semibold text-emerald-700">
                {formatIDR(balances.gateway)}
              </span>{' '}
              · Rek. Pencairan: <span className="font-mono text-slate-700">{activeBranch.bankAccount}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openWithdrawGateway}
          disabled={balances.gateway <= 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          Tarik Saldo ke Bank
        </button>
      </div>

      {/* 5 Cashflow KPI Cards matching reference */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Modal / Saldo Awal</p>
            <Landmark className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2.5 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(activeBranch.initialCapital)}
          </p>
          <button
            type="button"
            onClick={() => {
              setCapitalInput(activeBranch.initialCapital);
              setIsCapitalOpen(true);
            }}
            className="mt-2 text-xs font-medium text-violet-700 hover:text-violet-800"
          >
            + Set Modal Awal
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Saldo Bank</p>
          <p
            className={`mt-2.5 text-xl font-bold font-mono tabular-nums ${
              balances.bank < 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatIDR(balances.bank)}
          </p>
          <p className="mt-2 text-[11px] text-slate-400">{activeBranch.bankAccount}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
          <p className="mt-2.5 text-xl font-bold text-emerald-700 font-mono tabular-nums">
            {formatIDR(balances.totalIncome)}
          </p>
          <p className="mt-2 text-[11px] text-emerald-700">
            {branchEntries.filter((c) => c.type === 'income').length} transaksi masuk
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p className="mt-2.5 text-xl font-bold text-rose-600 font-mono tabular-nums">
            {formatIDR(balances.totalExpense)}
          </p>
          <p className="mt-2 text-[11px] text-rose-600">
            {branchEntries.filter((c) => c.type === 'expense').length} transaksi keluar
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Saldo Sekarang</p>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(balances.totalNow)}
          </p>
          <p className="mt-2 text-[11px] text-slate-500 font-mono tabular-nums">
            Tunai {formatIDR(balances.tunai)} · GW {formatIDR(balances.gateway)}
          </p>
        </div>
      </div>

      {/* Charts Row: Tren Cashflow Harian + Kategori Pengeluaran */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Tren Cashflow Harian</h2>
              <p className="text-xs text-slate-500">Perbandingan arus kas masuk vs keluar</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <span className="font-medium text-emerald-700">■ Pemasukan</span>
              <span className="font-medium text-rose-600">■ Pengeluaran</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTrend} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: unknown) => formatIDR(Number(value) || 0)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="#059669" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Kategori Pengeluaran</h2>
            <p className="text-xs text-slate-500">Distribusi pos biaya operasional & bahan baku</p>
          </div>
          {expenseCategories.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Belum ada pengeluaran tercatat.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-center">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseCategories}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {expenseCategories.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: unknown) => formatIDR(Number(value) || 0)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 text-xs">
                {expenseCategories.map((cat, idx) => (
                  <div key={cat.name} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="truncate text-slate-700">{cat.name}</span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatIDR(cat.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cashflow Ledger Table */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Mutasi Cashflow Terkini</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-4 py-3">Kategori & Deskripsi</th>
                <th className="px-4 py-3">Akun</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                    {formatShortDate(c.date)}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-900">{c.description}</p>
                    <p className="text-[11px] text-slate-500">{c.category}</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {c.type === 'transfer' && c.toAccount
                      ? `${c.account} → ${c.toAccount}`
                      : c.account}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      c.type === 'income'
                        ? 'text-emerald-700'
                        : c.type === 'expense'
                        ? 'text-rose-600'
                        : 'text-violet-700'
                    }`}
                  >
                    {c.type === 'income' ? '+' : c.type === 'expense' ? '-' : ''}
                    {formatIDR(c.amount)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => deleteCashflow(c.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-rose-500 hover:bg-rose-50"
                      title="Hapus mutasi"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Cashflow Transaction Modal */}
      <Modal
        open={isAddTxOpen}
        onClose={() => setIsAddTxOpen(false)}
        title="Catat Pemasukan / Pengeluaran"
      >
        <form onSubmit={handleAddTx} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                setTxCategory('Penjualan Lainnya');
              }}
              className={`rounded-lg py-2.5 font-semibold ${
                txType === 'income'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 text-slate-600'
              }`}
            >
              Pemasukan (+)
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                setTxCategory('Bahan Baku');
              }}
              className={`rounded-lg py-2.5 font-semibold ${
                txType === 'expense'
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-200 text-slate-600'
              }`}
            >
              Pengeluaran (-)
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Akun Kas</label>
              <select
                value={txAccount}
                onChange={(e) => setTxAccount(e.target.value as AccountSource)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              >
                <option value="Bank">Bank / Transfer</option>
                <option value="Tunai">Kas Tunai</option>
                <option value="Gateway">Payment Gateway</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Kategori</label>
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
              >
                {txType === 'expense' ? (
                  <>
                    <option value="Bahan Baku">Bahan Baku</option>
                    <option value="Kemasan">Kemasan</option>
                    <option value="Operasional & Listrik">Operasional & Listrik</option>
                    <option value="Gaji & Shift">Gaji & Shift</option>
                    <option value="Marketing & Iklan">Marketing & Iklan</option>
                    <option value="Sewa Tempat">Sewa Tempat</option>
                  </>
                ) : (
                  <>
                    <option value="Penjualan POS">Penjualan POS</option>
                    <option value="Catering / B2B">Catering / B2B</option>
                    <option value="Suntikan Modal">Suntikan Modal</option>
                    <option value="Penjualan Lainnya">Penjualan Lainnya</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                min={1}
                required
                value={txAmount}
                onChange={(e) => setTxAmount(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Deskripsi</label>
            <input
              type="text"
              required
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              placeholder="Contoh: Beli gas elpiji 12kg + es batu kristal"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddTxOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Simpan Transaksi
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer / Withdraw Modal */}
      <Modal
        open={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
        title="Transfer Antar Akun / Tarik Saldo"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Dari Akun</label>
              <select
                value={transferFrom}
                onChange={(e) => setTransferFrom(e.target.value as AccountSource)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="Gateway">Payment Gateway ({formatIDR(balances.gateway)})</option>
                <option value="Tunai">Tunai ({formatIDR(balances.tunai)})</option>
                <option value="Bank">Bank ({formatIDR(balances.bank)})</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Ke Akun</label>
              <select
                value={transferTo}
                onChange={(e) => setTransferTo(e.target.value as AccountSource)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="Bank">Bank</option>
                <option value="Tunai">Tunai</option>
                <option value="Gateway">Payment Gateway</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nominal Transfer (Rp)</label>
            <input
              type="number"
              min={1}
              required
              value={transferAmount}
              onChange={(e) => setTransferAmount(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Catatan</label>
            <input
              type="text"
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="Contoh: Setor tunai kasir ke rekening bank"
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsTransferOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Proses Transfer
            </button>
          </div>
        </form>
      </Modal>

      {/* Set Modal Awal */}
      <Modal
        open={isCapitalOpen}
        onClose={() => setIsCapitalOpen(false)}
        title={`Set Modal Awal · ${activeBranch.name}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateBranchCapital(activeBranch.id, Math.max(0, capitalInput));
            setIsCapitalOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">Modal / Saldo Awal (Rp)</label>
            <input
              type="number"
              min={0}
              value={capitalInput}
              onChange={(e) => setCapitalInput(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsCapitalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"
            >
              Simpan Modal
            </button>
          </div>
        </form>
      </Modal>

      {/* Kelola Hutang Modal */}
      <Modal
        open={isDebtOpen}
        onClose={() => setIsDebtOpen(false)}
        title="Kelola Hutang Supplier & Usaha"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4 text-xs">
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {state.debts.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 p-3.5">
                <div>
                  <p className="font-semibold text-slate-900">{d.creditor}</p>
                  <p className="text-slate-500">
                    {d.description} · Jatuh tempo {formatShortDate(d.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatIDR(d.amount)}
                  </span>
                  {d.status === 'Belum Lunas' ? (
                    <button
                      type="button"
                      onClick={() => payDebt(d.id, 'Bank')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                    >
                      Bayar
                    </button>
                  ) : (
                    <span className="font-semibold text-emerald-700">Lunas</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!debtCreditor.trim()) return;
              addDebt({
                creditor: debtCreditor.trim(),
                description: debtDesc.trim() || 'Tagihan supplier',
                amount: debtAmount,
                dueDate: debtDue,
                status: 'Belum Lunas',
              });
              setDebtCreditor('');
              setDebtDesc('');
            }}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
          >
            <p className="font-semibold text-slate-800">Tambah Catatan Hutang Baru</p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={debtCreditor}
                onChange={(e) => setDebtCreditor(e.target.value)}
                placeholder="Nama Supplier / Kreditur"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
              <input
                type="number"
                min={1}
                value={debtAmount}
                onChange={(e) => setDebtAmount(Number(e.target.value) || 0)}
                placeholder="Nominal"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono tabular-nums"
              />
              <input
                type="text"
                value={debtDesc}
                onChange={(e) => setDebtDesc(e.target.value)}
                placeholder="Keterangan invoice"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
              <input
                type="date"
                value={debtDue}
                onChange={(e) => setDebtDue(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
            >
              + Tambah Hutang
            </button>
          </form>
        </div>
      </Modal>

      {/* Aset Tetap Modal */}
      <Modal
        open={isAssetOpen}
        onClose={() => setIsAssetOpen(false)}
        title="Daftar Aset Tetap Usaha"
        subtitle="Otomatis masuk dalam perhitungan Neraca di Laporan Keuangan."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4 text-xs">
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {state.assets.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 p-3.5">
                <div>
                  <p className="font-semibold text-slate-900">{a.name}</p>
                  <p className="text-slate-500">
                    {a.category} · Beli {formatShortDate(a.purchaseDate)}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-semibold text-slate-900">{formatIDR(a.value)}</p>
                  <p className="text-[11px] text-slate-500">
                    Susut {formatIDR(a.depreciationPerMonth)}/bln
                  </p>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!assetName.trim()) return;
              addAsset({
                name: assetName.trim(),
                category: assetCat,
                purchaseDate: new Date().toISOString().slice(0, 10),
                value: assetVal,
                depreciationPerMonth: Math.round(assetVal / 60),
              });
              setAssetName('');
            }}
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
          >
            <p className="font-semibold text-slate-800">Tambah Aset Baru</p>
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Nama peralatan"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
              <input
                type="text"
                value={assetCat}
                onChange={(e) => setAssetCat(e.target.value)}
                placeholder="Kategori"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2"
              />
              <input
                type="number"
                min={1}
                value={assetVal}
                onChange={(e) => setAssetVal(Number(e.target.value) || 0)}
                placeholder="Nilai (Rp)"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
            >
              + Tambah Aset
            </button>
          </form>
        </div>
      </Modal>

      {/* Tambah Cabang Modal */}
      <Modal
        open={isBranchOpen}
        onClose={() => setIsBranchOpen(false)}
        title="Tambah Worksheet Cabang / Outlet Baru"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!branchName.trim()) return;
            addBranch({
              name: branchName.trim(),
              address: branchAddress.trim() || 'Indonesia',
              bankAccount: branchBank.trim() || 'BCA ••••••0001',
              initialCapital: branchCap,
            });
            setBranchName('');
            setBranchAddress('');
            setIsBranchOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nama Cabang / Outlet</label>
            <input
              type="text"
              required
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              placeholder="Contoh: Mentai Goo - Cabang Bintaro"
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Alamat</label>
            <input
              type="text"
              value={branchAddress}
              onChange={(e) => setBranchAddress(e.target.value)}
              placeholder="Alamat lengkap outlet"
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Rekening Pencairan</label>
              <input
                type="text"
                value={branchBank}
                onChange={(e) => setBranchBank(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Modal Awal (Rp)</label>
              <input
                type="number"
                min={0}
                value={branchCap}
                onChange={(e) => setBranchCap(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsBranchOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"
            >
              Buat Cabang
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
