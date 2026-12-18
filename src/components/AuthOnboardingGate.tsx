import React, { useState } from 'react';
import {
  ArrowRight,
  Database,
  Layers,
  Loader2,
  LogOut,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';

function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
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
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0 7.31 0 3.25 2.69 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export function AuthOnboardingGate() {
  const {
    user,
    authReady,
    cloudLoading,
    cloudBusy,
    availableStaffInvites,
    enterStaffWorkspace,
    signIn,
    signOut,
    initializeEmptyBusiness,
    loadDemoData,
  } = useBusiness();

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Empty business onboarding form
  const [outletName, setOutletName] = useState('');
  const [address, setAddress] = useState('');
  const [initialCapital, setInitialCapital] = useState('1000000');
  const [dailyFixedCost, setDailyFixedCost] = useState('300000');
  const [dailyRevenueTarget, setDailyRevenueTarget] = useState('1000000');
  const [bankAccount, setBankAccount] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signIn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Jendela login Google ditutup sebelum selesai. Silakan coba lagi.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Browser memblokir jendela login. Izinkan popup lalu klik tombol masuk lagi.');
      } else {
        setAuthError('Gagal masuk dengan Google. Periksa koneksi internet Anda lalu coba lagi.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleStartEmpty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outletName.trim()) {
      setFormError('Masukkan nama usaha atau outlet Anda terlebih dahulu.');
      return;
    }
    setFormError(null);
    await initializeEmptyBusiness({
      name: outletName.trim(),
      address: address.trim(),
      initialCapital: Math.max(0, Number(initialCapital) || 0),
      dailyFixedCost: Math.max(0, Number(dailyFixedCost) || 0),
      dailyRevenueTarget: Math.max(0, Number(dailyRevenueTarget) || 0),
      bankAccount: bankAccount.trim(),
    });
  };

  // 1. Loading Auth or Initial Cloud State
  if (!authReady || (user && cloudLoading)) {
    return (
      <div className="min-h-screen bg-[#F4F6FA] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandMark size={38} />
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>Menyiapkan workspace KasirLoka Anda...</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. Signed-Out Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F4F6FA] flex flex-col lg:flex-row">
        {/* Left Brand Panel (Midnight Ink) */}
        <div className="bg-[#0F172A] text-slate-100 lg:w-[46%] p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size={32} />
            <span className="font-display text-xl font-bold tracking-tight text-white">
              KasirLoka
            </span>
          </div>

          <div className="my-12 lg:my-0 space-y-6 max-w-md">
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-white">
              Sistem Kasir, Resep 4-Tahap, dan Keuangan Outlet F&B dalam Satu Cloud.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Catat penjualan harian, potong stok dari bahan baku hingga menu jual secara otomatis,
              atur akun karyawan dengan tampilan terpisah, dan simpan pembukuan aman lintas perangkat.
            </p>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-blue-400">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">Alur Produksi & Resep 4-Tahap</p>
                  <p className="text-xs text-slate-400">
                    Bahan Baku → Setengah Jadi → Produk Jadi per Batch → Menu Jual POS.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-blue-400">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">Akun Owner & Karyawan Terpisah</p>
                  <p className="text-xs text-slate-400">
                    Kasir, dapur, dan produksi login lewat Google dengan tampilan operasional khusus tanpa akses keuangan owner.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-blue-400">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">Data Cloud Privat & Siap Impor Multi-Bulan</p>
                  <p className="text-xs text-slate-400">
                    Data usaha tersimpan permanen dan mendukung impor laporan JSON multi-bulan kapan saja.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            KasirLoka · Sistem Operasional & Keuangan UMKM F&B
          </p>
        </div>

        {/* Right Sign-In Panel */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Masuk ke KasirLoka
              </h2>
              <p className="text-xs leading-relaxed text-slate-500">
                Masuk sebagai <strong>Pemilik Usaha</strong> atau <strong>Karyawan</strong>{' '}
                menggunakan akun Google Anda. Sistem akan otomatis membuka tampilan sesuai peran Anda.
              </p>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={authBusy}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {authBusy ? (
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              ) : (
                <GoogleIcon />
              )}
              <span>{authBusy ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google'}</span>
            </button>

            <div className="border-t border-slate-100 pt-4 text-[11px] leading-relaxed text-slate-500">
              Pemilik baru dapat langsung <strong>Mulai Usaha Baru dari Nol</strong>, sedangkan
              karyawan yang email-nya sudah didaftarkan pemilik akan langsung diarahkan ke Mode
              Operasional Karyawan.
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. First-Time Workspace Onboarding Gate (User Signed In, No Branches Yet)
  return (
    <div className="min-h-screen bg-[#F4F6FA] flex flex-col">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark size={28} />
            <span className="font-display text-lg font-bold text-slate-900">KasirLoka</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden sm:inline text-slate-500">{user.email}</span>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-5xl space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Halo, {user.displayName || 'Pemilik Usaha'} — Siapkan Outlet Anda
            </h1>
            <p className="text-sm text-slate-600">
              Mulai dari nol untuk usaha asli Anda, atau coba eksplorasi dulu dengan data contoh.
              Laporan bulan lalu & bulan ini bisa diimpor kapan saja dari menu Kelola Data.
            </p>
          </div>

          {/* Staff Invitation Entry Banner (if email was invited by an owner) */}
          {availableStaffInvites.length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                <Database className="h-4 w-4" />
                <span>Undangan Akses Karyawan Ditemukan</span>
              </div>
              <div className="space-y-2">
                {availableStaffInvites.map((invite) => (
                  <div
                    key={invite.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3"
                  >
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">{invite.outletName}</p>
                      <p className="text-slate-500">
                        Masuk sebagai <span className="font-semibold text-emerald-700 capitalize">{invite.role}</span> ({invite.staffName})
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void enterStaffWorkspace(invite)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <span>Masuk Mode Karyawan</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Option 1: Start Real Empty Business */}
            <form
              onSubmit={handleStartEmpty}
              className="lg:col-span-7 rounded-2xl border-2 border-blue-600 bg-white p-6 sm:p-7 shadow-xs space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-blue-600">
                    <Store className="h-4 w-4" />
                    <span className="text-xs font-semibold">Disarankan untuk Usaha Asli</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Mulai Usaha Baru (Data Kosong)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Mulai dari nol tanpa data contoh. Buat outlet pertama Anda, lalu input bahan
                    baku, resep, dan menu jual asli Anda.
                  </p>
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">
                    Nama Usaha / Outlet *
                  </label>
                  <input
                    type="text"
                    required
                    value={outletName}
                    onChange={(e) => setOutletName(e.target.value)}
                    placeholder="cth: Dimsum Mentai Berkah — Cabang Utama"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-slate-700">
                    Alamat Outlet (Opsional)
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="cth: Jl. Tebet Barat Dalam No. 12, Jakarta"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Modal Awal Kas (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={initialCapital}
                    onChange={(e) => setInitialCapital(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Rekening Bank / QRIS (Opsional)
                  </label>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    placeholder="cth: BCA •••• 5193"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Biaya Tetap Harian / BEP (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dailyFixedCost}
                    onChange={(e) => setDailyFixedCost(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Target Omzet Harian (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dailyRevenueTarget}
                    onChange={(e) => setDailyRevenueTarget(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={cloudBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {cloudBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyiapkan Outlet di Cloud...</span>
                  </>
                ) : (
                  <>
                    <span>Buat Outlet Kosong & Mulai Pakai</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Option 2: Try Demo Data First */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-500">Eksplorasi Fitur Terlebih Dahulu</p>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Coba dengan Data Contoh
                </h2>
                <p className="text-xs leading-relaxed text-slate-600">
                  Muat simulasi lengkap bisnis Dimsum & Mentai untuk melihat cara kerja alur stok
                  4-tahap, kasir POS, layar dapur KDS, dan laporan laba rugi secara langsung.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  <span>Contoh lengkap Bahan Baku → Adonan → Dimsum Jadi (40 pcs/batch) → Menu POS</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  <span>Contoh transaksi GrabFood, GoFood, QRIS, cashflow, dan analisis BEP harian</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                  <span>Kapan pun siap, Anda bisa menghapus data contoh dan memulai data usaha kosong</span>
                </li>
              </ul>

              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void loadDemoData()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60"
              >
                {cloudBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    <span>Memuat Data Contoh...</span>
                  </>
                ) : (
                  <span>Muat Data Contoh Dimsum & Mentai</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
