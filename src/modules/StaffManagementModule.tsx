import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';
import { StaffInvite, StaffRole } from '../types';

const ROLE_OPTIONS: { value: StaffRole; label: string; desc: string }[] = [
  {
    value: 'kasir',
    label: 'Kasir & Operasional',
    desc: 'Buka Kasir POS, Layar Dapur & Meja, Catat Produksi/Waste, dan Buka/Tutup Shift.',
  },
  {
    value: 'dapur',
    label: 'Tim Dapur (KDS)',
    desc: 'Fokus Layar Antrean Dapur, Status Meja, Cek Stok Bahan, dan Catat Waste.',
  },
  {
    value: 'produksi',
    label: 'Tim Produksi & Stok',
    desc: 'Fokus Catat Produksi Batch (Adonan/Dimsum), Cek Sisa Stok, Waste & Pantau Dapur.',
  },
];

export function StaffManagementModule() {
  const {
    ownerStaffList,
    inviteStaff,
    updateStaffInvite,
    deleteStaffInvite,
    setStaffPreview,
    cloudBusy,
    activeBranch,
  } = useBusiness();

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('kasir');
  const [previewRole, setPreviewRole] = useState<StaffRole>('kasir');
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedEmail = staffEmail.trim().toLowerCase();
    const trimmedName = staffName.trim();
    if (!trimmedName || !trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError('Masukkan nama karyawan dan alamat email Google yang valid.');
      return;
    }
    if (ownerStaffList.some((s) => s.staffEmail.toLowerCase() === trimmedEmail)) {
      setFormError('Email karyawan tersebut sudah terdaftar di daftar tim Anda.');
      return;
    }

    await inviteStaff({
      staffName: trimmedName,
      staffEmail: trimmedEmail,
      role,
    });
    setStaffName('');
    setStaffEmail('');
    setToast(
      `Akun ${trimmedName} (${trimmedEmail}) berhasil didaftarkan. Karyawan cukup login dengan email Google tersebut.`
    );
    setTimeout(() => setToast(null), 6000);
  };

  const handleToggleActive = async (invite: StaffInvite) => {
    await updateStaffInvite(invite, { active: !invite.active });
    setToast(
      invite.active
        ? `Akses ${invite.staffName} dinonaktifkan secara langsung.`
        : `Akses ${invite.staffName} diaktifkan kembali.`
    );
    setTimeout(() => setToast(null), 4000);
  };

  const handleChangeRole = async (invite: StaffInvite, nextRole: StaffRole) => {
    await updateStaffInvite(invite, { role: nextRole });
    setToast(`Peran ${invite.staffName} diubah ke ${nextRole.toUpperCase()}.`);
    setTimeout(() => setToast(null), 4000);
  };

  const handleDelete = async (invite: StaffInvite) => {
    await deleteStaffInvite(invite);
    setConfirmDeleteId(null);
    setToast(`Akun karyawan ${invite.staffName} dihapus.`);
    setTimeout(() => setToast(null), 4000);
  };

  const activeCount = ownerStaffList.filter((s) => s.active).length;
  const linkedCount = ownerStaffList.filter((s) => s.active && s.linkedUid).length;

  return (
    <div className="space-y-6">
      {/* Header + 1-Click Staff UI Preview */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Tim & Akun Karyawan
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Kelola akses kasir, dapur, dan produksi untuk outlet{' '}
            <span className="font-semibold text-slate-700">{activeBranch.name}</span>. Karyawan
            mendapat tampilan operasional tersendiri tanpa akses data keuangan owner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-2.5">
          <select
            value={previewRole}
            onChange={(e) => setPreviewRole(e.target.value as StaffRole)}
            aria-label="Pilih peran preview karyawan"
            className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="kasir">Peran: Kasir</option>
            <option value="dapur">Peran: Dapur</option>
            <option value="produksi">Peran: Produksi</option>
          </select>
          <button
            type="button"
            onClick={() => setStaffPreview(true, previewRole)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview Tampilan Karyawan</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Akun Karyawan</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {ownerStaffList.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Status Aktif</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-600 tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Sudah Login Google</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-blue-600 tabular-nums">
            {linkedCount}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Invite Form */}
        <form
          onSubmit={handleInvite}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Tambah Akun Karyawan
              </h2>
              <p className="text-xs text-slate-500">
                Masukkan email Google karyawan. Saat mereka login, aplikasi otomatis membuka mode
                karyawan.
              </p>
            </div>
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="space-y-3.5 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Nama Karyawan *</label>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="cth: Devi, Raka, Sinta"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Email Google Karyawan *
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="cth: devi.outlet@gmail.com"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-semibold text-slate-700">Peran & Tampilan Kerja</label>
              <div className="space-y-2">
                {ROLE_OPTIONS.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                      role === opt.value
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="staff-role"
                      value={opt.value}
                      checked={role === opt.value}
                      onChange={() => setRole(opt.value)}
                      className="mt-0.5 accent-blue-600"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">{opt.label}</p>
                      <p className="text-[11px] text-slate-500">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={cloudBusy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {cloudBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>Daftarkan Akun Karyawan</span>
          </button>
        </form>

        {/* Staff List + Security Isolation Explanation */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Daftar Karyawan Terdaftar
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {ownerStaffList.length} akun
              </span>
            </div>

            {ownerStaffList.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">Belum ada akun karyawan</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Tambahkan email Google kasir atau tim dapur di formulir sebelah kiri. Anda juga
                  bisa menekan tombol <strong>Preview Tampilan Karyawan</strong> di atas untuk
                  melihat antarmuka mereka sekarang.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {ownerStaffList.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {member.staffName}
                        </p>
                        <span
                          className={`text-[11px] font-semibold ${
                            !member.active
                              ? 'text-rose-600'
                              : member.linkedUid
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }`}
                        >
                          ·{' '}
                          {!member.active
                            ? 'Nonaktif'
                            : member.linkedUid
                            ? 'Aktif (Terhubung)'
                            : 'Menunggu Login Pertama'}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-slate-500 truncate">
                        {member.staffEmail}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={member.role}
                        onChange={(e) =>
                          void handleChangeRole(member, e.target.value as StaffRole)
                        }
                        aria-label={`Ubah peran ${member.staffName}`}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="kasir">Kasir</option>
                        <option value="dapur">Dapur</option>
                        <option value="produksi">Produksi</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => void handleToggleActive(member)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          member.active
                            ? 'border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {member.active ? (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            <span>Nonaktifkan</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Aktifkan</span>
                          </>
                        )}
                      </button>

                      {confirmDeleteId === member.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDelete(member)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(member.id)}
                          title="Hapus karyawan"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Permissions Matrix Card */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                <span>Yang Dapat Diakses Karyawan</span>
              </div>
              <ul className="space-y-1.5 text-slate-700">
                <li>• Transaksi Kasir POS & cetak struk pelanggan</li>
                <li>• Layar Dapur (KDS) & status meja dine-in</li>
                <li>• Catat produksi batch & food waste harian</li>
                <li>• Buka/tutup shift & hitung uang laci kasir</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Lock className="h-4 w-4 text-rose-600" />
                <span>Terkunci Khusus Pemilik (Owner)</span>
              </div>
              <ul className="space-y-1.5 text-slate-600">
                <li>• Saldo Kas & Rekening Bank, Cashflow, Hutang & Aset</li>
                <li>• Laporan Keuangan (Laba Rugi, Neraca, Arus Kas, BEP)</li>
                <li>• Harga Modal (HPP) bahan & nilai rupiah stok gudang</li>
                <li>• Kontak pelanggan/supplier, hapus data & edit harga menu</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
