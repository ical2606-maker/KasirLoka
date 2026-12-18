export type ModuleId =
  | 'overview'
  | 'pos'
  | 'kitchen'
  | 'sales'
  | 'customers'
  | 'inventory'
  | 'cashflow'
  | 'reports'
  | 'invoice'
  | 'hpp'
  | 'promo'
  | 'shift'
  | 'team';

export type StaffRole = 'kasir' | 'dapur' | 'produksi';

export interface StaffInvite {
  id: string;
  ownerId: string;
  staffEmail: string;
  staffName: string;
  role: StaffRole;
  active: boolean;
  outletName: string;
  linkedUid: string;
}

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer' | 'EDC' | 'Split';
export type SalesChannel = 'Offline' | 'GrabFood' | 'GoFood' | 'ShopeeFood' | 'Event';
export type ProductType = 'menu' | 'finished' | 'semi' | 'raw';
export type AccountSource = 'Tunai' | 'Bank' | 'Gateway';
export type LoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
export type KitchenStatus = 'baru' | 'dimasak' | 'siap' | 'selesai';
export type TableStatus = 'kosong' | 'terisi' | 'menunggu_bayar';

export interface RecipeIngredient {
  productId: string;
  qty: number; // qty consumed per 1 batch (for semi/finished) or per 1 portion sold (for menu)
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  initialCapital: number;
  dailyFixedCost: number;
  dailyRevenueTarget: number;
  bankAccount: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  type: ProductType;
  unit: string;
  stock: number | null; // null for menu items that deduct via recipe, or unlimited items
  minThreshold: number;
  hpp: number;
  price: number; // Sell price (used for 'menu')
  batchYield?: number; // Output qty produced per 1 batch (e.g. 40 pcs dimsum per 1 batch adonan)
  recipe?: RecipeIngredient[]; // BOM ingredients for menu, finished, or semi
  updatedAt: string;
  branchId: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  qty: number;
  unitPrice: number;
  unitHpp: number;
  note?: string;
}

export interface SaleTransaction {
  id: string;
  invoiceNo: string;
  date: string;
  branchId: string;
  cashier: string;
  shift: 'Pagi' | 'Siang' | 'Malam';
  channel: SalesChannel;
  tableLabel?: string;
  paymentMethod: PaymentMethod;
  customerId?: string;
  customerName: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  channelFee: number;
  total: number;
  totalHpp: number;
  paidAmount: number;
  status: 'Lunas' | 'Piutang';
  note?: string;
}

export interface KitchenTicket {
  id: string;
  invoiceNo: string;
  branchId: string;
  createdAt: string;
  channel: SalesChannel;
  tableLabel: string;
  customerName: string;
  items: {
    name: string;
    qty: number;
    note?: string;
  }[];
  status: KitchenStatus;
  priority: 'normal' | 'rush';
}

export interface DiningTable {
  id: string;
  number: string;
  capacity: number;
  zone: 'Indoor' | 'Outdoor' | 'Bar';
  status: TableStatus;
  guestName?: string;
  activeInvoice?: string;
  occupiedSince?: string;
}

export interface WasteLog {
  id: string;
  date: string;
  branchId: string;
  productId: string;
  productName: string;
  qty: number;
  unit: string;
  lossValue: number;
  reason: 'Basi / Kedaluwarsa' | 'Salah Masak' | 'Tumpah / Rusak' | 'Sisa Tutup Toko';
  note?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  totalSpent: number;
  unsyncedSpent: number;
  orderCount: number;
  lastOrderDate: string;
  notes?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  category: string;
  totalPurchased: number;
  outstandingDebt: number;
  lastSupplyDate: string;
}

export interface LoyaltyConfig {
  enabled: boolean;
  tiers: {
    tier: LoyaltyTier;
    minSpent: number;
    discountPercent: number;
  }[];
}

export interface CashflowEntry {
  id: string;
  date: string;
  branchId: string;
  type: 'income' | 'expense' | 'transfer';
  category: string;
  description: string;
  account: AccountSource;
  toAccount?: AccountSource;
  amount: number;
  referenceId?: string;
}

export interface DebtItem {
  id: string;
  creditor: string;
  description: string;
  amount: number;
  dueDate: string;
  status: 'Belum Lunas' | 'Lunas';
}

export interface FixedAsset {
  id: string;
  name: string;
  category: string;
  purchaseDate: string;
  value: number;
  depreciationPerMonth: number;
}

export interface ShiftRecord {
  id: string;
  branchId: string;
  cashier: string;
  shiftName: 'Pagi' | 'Siang' | 'Malam';
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  expectedCash: number;
  actualCash?: number;
  nonCashSales: number;
  cashSales: number;
  transactionCount: number;
  status: 'Aktif' | 'Selesai';
  notes?: string;
}

export interface BusinessState {
  branches: Branch[];
  activeBranchId: string;
  products: Product[];
  sales: SaleTransaction[];
  kitchenTickets: KitchenTicket[];
  tables: DiningTable[];
  wasteLogs: WasteLog[];
  customers: Customer[];
  suppliers: Supplier[];
  loyalty: LoyaltyConfig;
  cashflow: CashflowEntry[];
  debts: DebtItem[];
  assets: FixedAsset[];
  shifts: ShiftRecord[];
}
