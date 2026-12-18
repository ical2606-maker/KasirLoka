import {
  AccountSource,
  CashflowEntry,
  DebtItem,
  Product,
  ProductType,
  SalesChannel,
  SaleTransaction,
  ShiftRecord,
  WasteLog,
} from '../types';

export interface KasirLokaImportBundle {
  periodLabel: string;
  products: Product[];
  sales: SaleTransaction[];
  cashflow: CashflowEntry[];
  debts: DebtItem[];
  wasteLogs: WasteLog[];
  shifts: ShiftRecord[];
}

export const ANTIGRAVITY_PROMPT_TEMPLATE = `Tolong konversi file laporan penjualan, cashflow, dan stok usaha saya (bulan lalu dan/atau bulan ini) menjadi 1 file JSON berformat standar KasirLoka seperti skema berikut.

ATURAN WAJIB:
1. Semua angka harus integer/number positif (tanpa "Rp", tanpa tanda titik pemisah ribuan; stok minus ubah ke 0).
2. Tanggal transaksi format ISO "YYYY-MM-DDTHH:mm:ssZ", tanggal cashflow/waste/hutang format "YYYY-MM-DD".
3. Kategori "type" produk hanya boleh: "raw" (Bahan Baku), "semi" (Setengah Jadi), "finished" (Produk Jadi), atau "menu" (Menu Jual POS).
4. "channel" hanya boleh: "Offline" | "GrabFood" | "GoFood" | "ShopeeFood" | "Event".
5. "paymentMethod" hanya boleh: "Tunai" | "QRIS" | "Transfer" | "EDC" | "Split".
6. "account" cashflow hanya boleh: "Tunai" | "Bank" | "Gateway".
7. "status" penjualan hanya boleh: "Lunas" | "Piutang".
8. Keluarkan HANYA JSON valid agar bisa langsung saya simpan sebagai file .json dan unggah ke KasirLoka (Mode Gabung Multi-Bulan).

SKEMA JSON KASIRLOKA:
{
  "periodLabel": "November - Desember 2026",
  "products": [
    {
      "sku": "BB-001",
      "name": "Daging Ayam Giling",
      "category": "Protein",
      "type": "raw",
      "unit": "g",
      "stock": 2500,
      "minThreshold": 500,
      "hpp": 55,
      "price": 0,
      "batchYield": 1
    }
  ],
  "sales": [
    {
      "invoiceNo": "INV-261115-001",
      "date": "2026-11-15T14:00:00Z",
      "cashier": "Devi",
      "shift": "Siang",
      "channel": "GrabFood",
      "paymentMethod": "Transfer",
      "customerName": "Rekap GrabFood 15 Nov",
      "items": [
        { "productName": "Dimsum Mentai Isi 6", "qty": 12, "unitPrice": 28000, "unitHpp": 12000 }
      ],
      "subtotal": 336000,
      "discount": 0,
      "channelFee": 67200,
      "total": 336000,
      "totalHpp": 144000,
      "paidAmount": 336000,
      "status": "Lunas",
      "note": "Rekap harian November 2026"
    }
  ],
  "cashflow": [
    {
      "date": "2026-11-15",
      "type": "expense",
      "category": "Belanja Bahan Baku",
      "description": "Belanja pasar harian",
      "account": "Bank",
      "amount": 450000
    }
  ],
  "debts": [
    {
      "creditor": "Supplier Protein",
      "description": "Nota tempo November",
      "amount": 480000,
      "dueDate": "2026-12-31",
      "status": "Belum Lunas"
    }
  ],
  "wasteLogs": [
    {
      "date": "2026-11-20",
      "productName": "Dimsum/pcs",
      "qty": 5,
      "unit": "pcs",
      "lossValue": 5000,
      "reason": "Basi / Kedaluwarsa",
      "note": "Sisa tutup toko"
    }
  ],
  "shifts": [
    {
      "cashier": "Devi",
      "shiftName": "Siang",
      "openedAt": "2026-11-01T09:00:00Z",
      "closedAt": "2026-11-30T21:00:00Z",
      "openingCash": 0,
      "expectedCash": 1500000,
      "actualCash": 1500000,
      "cashSales": 1500000,
      "nonCashSales": 2100000,
      "transactionCount": 120,
      "status": "Selesai",
      "notes": "Rekap shift November 2026"
    }
  ]
}`;

const VALID_TYPES: ProductType[] = ['raw', 'semi', 'finished', 'menu'];
const VALID_CHANNELS: SalesChannel[] = ['Offline', 'GrabFood', 'GoFood', 'ShopeeFood', 'Event'];
const VALID_PAYMENTS: SaleTransaction['paymentMethod'][] = ['Tunai', 'QRIS', 'Transfer', 'EDC', 'Split'];
const VALID_ACCOUNTS: AccountSource[] = ['Tunai', 'Bank', 'Gateway'];
const VALID_REASONS: WasteLog['reason'][] = [
  'Basi / Kedaluwarsa',
  'Salah Masak',
  'Tumpah / Rusak',
  'Sisa Tutup Toko',
];

function safeNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function makeCleanId(prefix: string, idx: number): string {
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${Date.now()}-${idx}-${rand}`;
}

export function parseKasirLokaJsonBundle(
  rawText: string,
  branchId: string
): KasirLokaImportBundle {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Isi file JSON tidak valid.');
  }

  const nowIso = new Date().toISOString();
  const todayDate = nowIso.slice(0, 10);
  const periodLabel = String(parsed.periodLabel || 'Impor Laporan').slice(0, 80);

  const rawProducts = Array.isArray(parsed.products) ? parsed.products : [];
  const products: Product[] = rawProducts.slice(0, 250).map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const type: ProductType = VALID_TYPES.includes(r.type as ProductType)
      ? (r.type as ProductType)
      : 'raw';
    return {
      id: makeCleanId('imp-p', idx),
      sku: String(r.sku || `IMP-${String(idx + 1).padStart(3, '0')}`).slice(0, 64),
      name: String(r.name || `Item ${idx + 1}`).slice(0, 140),
      category: String(r.category || 'Umum').slice(0, 80),
      type,
      unit: String(r.unit || 'pcs').slice(0, 32),
      stock: type === 'menu' && r.stock === null ? null : safeNum(r.stock, 0),
      minThreshold: safeNum(r.minThreshold, 5),
      hpp: Math.round(safeNum(r.hpp, 0)),
      price: Math.round(safeNum(r.price, 0)),
      batchYield: Math.max(1, safeNum(r.batchYield, 1)),
      recipe: [],
      updatedAt: nowIso,
      branchId,
    };
  });

  const rawSales = Array.isArray(parsed.sales) ? parsed.sales : [];
  const sales: SaleTransaction[] = rawSales.slice(0, 200).map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const channel: SalesChannel = VALID_CHANNELS.includes(r.channel as SalesChannel)
      ? (r.channel as SalesChannel)
      : 'Offline';
    const paymentMethod = VALID_PAYMENTS.includes(r.paymentMethod as SaleTransaction['paymentMethod'])
      ? (r.paymentMethod as SaleTransaction['paymentMethod'])
      : 'Tunai';
    const shift =
      r.shift === 'Pagi' || r.shift === 'Siang' || r.shift === 'Malam' ? r.shift : 'Siang';
    const status: 'Lunas' | 'Piutang' = r.status === 'Piutang' ? 'Piutang' : 'Lunas';
    const total = Math.round(safeNum(r.total, 0));
    const rawItems = Array.isArray(r.items) && r.items.length > 0 ? r.items : null;
    const items = rawItems
      ? rawItems.slice(0, 50).map((it, j) => {
          const obj = (it ?? {}) as Record<string, unknown>;
          return {
            productId: String(obj.productId || `imp-item-${j}`).slice(0, 64),
            productName: String(obj.productName || 'Penjualan Menu').slice(0, 140),
            qty: Math.max(1, safeNum(obj.qty, 1)),
            unitPrice: Math.round(safeNum(obj.unitPrice, total)),
            unitHpp: Math.round(safeNum(obj.unitHpp, 0)),
          };
        })
      : [
          {
            productId: 'imp-summary',
            productName: String(r.customerName || 'Rekap Penjualan').slice(0, 140),
            qty: 1,
            unitPrice: total,
            unitHpp: Math.round(safeNum(r.totalHpp, 0)),
          },
        ];

    return {
      id: makeCleanId('imp-tx', idx),
      invoiceNo: String(r.invoiceNo || `IMP-${Date.now().toString().slice(-4)}-${idx + 1}`).slice(
        0,
        64
      ),
      date: String(r.date || nowIso).slice(0, 64),
      branchId,
      cashier: String(r.cashier || 'Kasir').slice(0, 100),
      shift,
      channel,
      tableLabel: String(r.tableLabel || '').slice(0, 64) || undefined,
      paymentMethod,
      customerName: String(r.customerName || 'Pelanggan').slice(0, 120),
      items,
      subtotal: Math.round(safeNum(r.subtotal, total)),
      discount: Math.round(safeNum(r.discount, 0)),
      channelFee: Math.round(safeNum(r.channelFee, 0)),
      total,
      totalHpp: Math.round(safeNum(r.totalHpp, 0)),
      paidAmount: status === 'Lunas' ? Math.round(safeNum(r.paidAmount, total)) : Math.round(safeNum(r.paidAmount, 0)),
      status,
      note: String(r.note || '').slice(0, 300) || undefined,
    };
  });

  const rawCashflow = Array.isArray(parsed.cashflow) ? parsed.cashflow : [];
  const cashflow: CashflowEntry[] = rawCashflow.slice(0, 200).map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const type: CashflowEntry['type'] =
      r.type === 'income' || r.type === 'expense' || r.type === 'transfer' ? r.type : 'expense';
    const account: AccountSource = VALID_ACCOUNTS.includes(r.account as AccountSource)
      ? (r.account as AccountSource)
      : 'Tunai';
    const toAccount = VALID_ACCOUNTS.includes(r.toAccount as AccountSource)
      ? (r.toAccount as AccountSource)
      : undefined;
    return {
      id: makeCleanId('imp-cf', idx),
      date: String(r.date || todayDate).slice(0, 32),
      branchId,
      type,
      category: String(r.category || 'Operasional').slice(0, 80),
      description: String(r.description || 'Catatan impor laporan').slice(0, 300),
      account,
      toAccount,
      amount: Math.round(safeNum(r.amount, 0)),
    };
  });

  const rawDebts = Array.isArray(parsed.debts) ? parsed.debts : [];
  const debts: DebtItem[] = rawDebts.slice(0, 50).map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    return {
      id: makeCleanId('imp-d', idx),
      creditor: String(r.creditor || 'Supplier').slice(0, 120),
      description: String(r.description || 'Hutang usaha').slice(0, 300),
      amount: Math.round(safeNum(r.amount, 0)),
      dueDate: String(r.dueDate || todayDate).slice(0, 32),
      status: r.status === 'Lunas' ? 'Lunas' : 'Belum Lunas',
    };
  });

  const rawWaste = Array.isArray(parsed.wasteLogs) ? parsed.wasteLogs : [];
  const wasteLogs: WasteLog[] = rawWaste.slice(0, 80).map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const reason = VALID_REASONS.includes(r.reason as WasteLog['reason'])
      ? (r.reason as WasteLog['reason'])
      : 'Basi / Kedaluwarsa';
    return {
      id: makeCleanId('imp-w', idx),
      date: String(r.date || todayDate).slice(0, 32),
      branchId,
      productId: String(r.productId || 'imp-waste-item').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'imp-waste',
      productName: String(r.productName || 'Produk Waste').slice(0, 140),
      qty: Math.max(0.01, safeNum(r.qty, 1)),
      unit: String(r.unit || 'pcs').slice(0, 32),
      lossValue: Math.round(safeNum(r.lossValue, 0)),
      reason,
      note: String(r.note || '').slice(0, 300) || undefined,
    };
  });

  const rawShifts = Array.isArray(parsed.shifts) ? parsed.shifts : [];
  const shifts: ShiftRecord[] = rawShifts.slice(0, 60).map((item, idx) => {
    const r = (item ?? {}) as Record<string, unknown>;
    const shiftName =
      r.shiftName === 'Pagi' || r.shiftName === 'Siang' || r.shiftName === 'Malam'
        ? r.shiftName
        : 'Siang';
    const status: 'Aktif' | 'Selesai' = r.status === 'Aktif' ? 'Aktif' : 'Selesai';
    return {
      id: makeCleanId('imp-sh', idx),
      branchId,
      cashier: String(r.cashier || 'Kasir').slice(0, 100),
      shiftName,
      openedAt: String(r.openedAt || nowIso).slice(0, 64),
      closedAt: status === 'Selesai' ? String(r.closedAt || nowIso).slice(0, 64) : undefined,
      openingCash: Math.round(safeNum(r.openingCash, 0)),
      expectedCash: Math.round(safeNum(r.expectedCash, 0)),
      actualCash: status === 'Selesai' ? Math.round(safeNum(r.actualCash, 0)) : undefined,
      cashSales: Math.round(safeNum(r.cashSales, 0)),
      nonCashSales: Math.round(safeNum(r.nonCashSales, 0)),
      transactionCount: Math.round(safeNum(r.transactionCount, 0)),
      status,
      notes: String(r.notes || '').slice(0, 300) || undefined,
    };
  });

  return { periodLabel, products, sales, cashflow, debts, wasteLogs, shifts };
}
