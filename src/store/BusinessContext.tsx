import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import { SEED_DATA } from '../data/seedData';
import { loadUploadedMentaiGooReports } from '../data/mentaiGooImport';
import { ParsedMentaiGooDataset } from '../utils/mentaiGooCsvParser';
import { KasirLokaImportBundle } from '../utils/antigravityReportFormat';
import {
  AccountSource,
  Branch,
  BusinessState,
  CashflowEntry,
  Customer,
  DebtItem,
  DiningTable,
  FixedAsset,
  KitchenStatus,
  KitchenTicket,
  LoyaltyConfig,
  LoyaltyTier,
  Product,
  RecipeIngredient,
  SaleTransaction,
  ShiftRecord,
  StaffInvite,
  StaffRole,
  Supplier,
  TableStatus,
  WasteLog,
} from '../types';

export function computeRecipeHpp(
  recipe: RecipeIngredient[] | undefined,
  batchYield: number | undefined,
  allProducts: Product[]
): number {
  if (!recipe || recipe.length === 0) return 0;
  const totalCost = recipe.reduce((sum, ing) => {
    const src = allProducts.find((p) => p.id === ing.productId);
    if (!src) return sum;
    return sum + src.hpp * ing.qty;
  }, 0);
  const divisor = batchYield && batchYield > 0 ? batchYield : 1;
  return Math.round(totalCost / divisor);
}

export function computeAvailablePortions(product: Product, allProducts: Product[]): number | null {
  if (!product.recipe || product.recipe.length === 0) {
    return product.stock;
  }
  let minPortions: number | null = null;
  for (const ing of product.recipe) {
    if (ing.qty <= 0) continue;
    const src = allProducts.find((p) => p.id === ing.productId);
    if (!src || src.stock === null) continue;
    const possible = Math.floor(src.stock / ing.qty);
    if (minPortions === null || possible < minPortions) {
      minPortions = possible;
    }
  }
  return minPortions;
}

const DEFAULT_LOYALTY: LoyaltyConfig = {
  enabled: true,
  tiers: [
    { tier: 'Bronze', minSpent: 0, discountPercent: 0 },
    { tier: 'Silver', minSpent: 200000, discountPercent: 3 },
    { tier: 'Gold', minSpent: 500000, discountPercent: 5 },
    { tier: 'Platinum', minSpent: 1000000, discountPercent: 10 },
  ],
};

const EMPTY_STATE: BusinessState = {
  branches: [],
  activeBranchId: '',
  products: [],
  sales: [],
  kitchenTickets: [],
  tables: [],
  wasteLogs: [],
  customers: [],
  suppliers: [],
  loyalty: DEFAULT_LOYALTY,
  cashflow: [],
  debts: [],
  assets: [],
  shifts: [],
};

const FALLBACK_BRANCH: Branch = {
  id: 'default',
  name: 'Outlet Utama',
  address: '',
  initialCapital: 0,
  dailyFixedCost: 300000,
  dailyRevenueTarget: 1000000,
  bankAccount: '',
};

const SUBCOLLECTIONS = [
  'branches',
  'products',
  'sales',
  'kitchenTickets',
  'tables',
  'wasteLogs',
  'customers',
  'suppliers',
  'cashflow',
  'debts',
  'assets',
  'shifts',
] as const;

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

function clip(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const trimmed = (val ?? fallback).trim();
  if (!trimmed && fallback) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function nonNeg(val: number | undefined | null): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, val);
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export interface EmptyBusinessInput {
  name: string;
  address: string;
  initialCapital: number;
  dailyFixedCost: number;
  dailyRevenueTarget: number;
  bankAccount: string;
}

interface BusinessContextValue {
  user: User | null;
  authReady: boolean;
  cloudLoading: boolean;
  cloudBusy: boolean;
  onboardingCompleted: boolean;
  accountMode: 'owner' | 'staff';
  workspaceOwnerId: string | null;
  activeStaffProfile: StaffInvite | null;
  availableStaffInvites: StaffInvite[];
  ownerStaffList: StaffInvite[];
  staffPreviewMode: boolean;
  staffPreviewRole: StaffRole;
  setStaffPreview: (enabled: boolean, role?: StaffRole) => void;
  enterStaffWorkspace: (invite: StaffInvite) => Promise<void>;
  exitToOwnerWorkspace: () => void;
  inviteStaff: (input: { staffName: string; staffEmail: string; role: StaffRole }) => Promise<void>;
  updateStaffInvite: (
    invite: StaffInvite,
    patch: { staffName?: string; role?: StaffRole; active?: boolean }
  ) => Promise<void>;
  deleteStaffInvite: (invite: StaffInvite) => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  initializeEmptyBusiness: (input: EmptyBusinessInput) => Promise<void>;
  loadDemoData: () => Promise<void>;
  importMentaiGooReports: (customDataset?: ParsedMentaiGooDataset) => Promise<ParsedMentaiGooDataset | null>;
  importJsonReportBundle: (
    bundle: KasirLokaImportBundle,
    mode: 'merge' | 'replace'
  ) => Promise<{ products: number; sales: number; cashflow: number } | null>;
  state: BusinessState;
  activeBranch: Branch;
  setActiveBranch: (branchId: string) => void;
  addBranch: (branch: Omit<Branch, 'id' | 'dailyFixedCost' | 'dailyRevenueTarget'>) => void;
  updateBranchCapital: (branchId: string, initialCapital: number) => void;
  updateBranchTargets: (branchId: string, dailyFixedCost: number, dailyRevenueTarget: number) => void;
  recordSale: (sale: Omit<SaleTransaction, 'id' | 'invoiceNo'>) => SaleTransaction;
  markSalePaid: (saleId: string, account: AccountSource) => void;
  deleteSale: (saleId: string) => void;
  advanceKitchenTicket: (ticketId: string, nextStatus: KitchenStatus) => void;
  toggleKitchenPriority: (ticketId: string) => void;
  updateTableStatus: (tableId: string, status: TableStatus, guestName?: string) => void;
  recordWaste: (input: {
    productId: string;
    qty: number;
    reason: WasteLog['reason'];
    note?: string;
  }) => void;
  upsertProduct: (product: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => void;
  updateProductRecipe: (productId: string, recipe: RecipeIngredient[], batchYield?: number) => void;
  deleteProduct: (productId: string) => void;
  adjustStock: (
    productId: string,
    delta: number,
    recordExpense?: { unitCost: number; account: AccountSource; note: string }
  ) => void;
  executeBatchProduction: (productId: string, batchCount: number, customYieldTotal?: number) => void;
  addCustomer: (
    customer: Omit<Customer, 'id' | 'totalSpent' | 'unsyncedSpent' | 'orderCount' | 'lastOrderDate'>
  ) => void;
  syncAllCustomerLoyalty: () => void;
  addSupplier: (
    supplier: Omit<Supplier, 'id' | 'totalPurchased' | 'outstandingDebt' | 'lastSupplyDate'>
  ) => void;
  updateLoyaltyConfig: (config: LoyaltyConfig) => void;
  getCustomerTier: (totalSpent: number) => { tier: LoyaltyTier; discountPercent: number };
  addCashflow: (entry: Omit<CashflowEntry, 'id'>) => void;
  deleteCashflow: (id: string) => void;
  transferBetweenAccounts: (from: AccountSource, to: AccountSource, amount: number, note: string) => void;
  addDebt: (debt: Omit<DebtItem, 'id'>) => void;
  payDebt: (debtId: string, account: AccountSource) => void;
  addAsset: (asset: Omit<FixedAsset, 'id'>) => void;
  openShift: (cashier: string, shiftName: 'Pagi' | 'Siang' | 'Malam', openingCash: number) => void;
  closeShift: (shiftId: string, actualCash: number, notes: string) => void;
  resetDemoData: () => void;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);

  // Dual-Role Workspace State
  const [accountMode, setAccountMode] = useState<'owner' | 'staff'>('owner');
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState<string | null>(null);
  const [activeStaffProfile, setActiveStaffProfile] = useState<StaffInvite | null>(null);
  const [availableStaffInvites, setAvailableStaffInvites] = useState<StaffInvite[]>([]);
  const [ownerStaffList, setOwnerStaffList] = useState<StaffInvite[]>([]);
  const [staffPreviewMode, setStaffPreviewMode] = useState(false);
  const [staffPreviewRole, setStaffPreviewRole] = useState<StaffRole>('kasir');

  const [state, setState] = useState<BusinessState>(EMPTY_STATE);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const stateRef = useRef<BusinessState>(state);
  stateRef.current = state;

  if (fatalError) {
    throw fatalError;
  }

  const reportError = (error: unknown, operationType: OperationType, path: string | null) => {
    try {
      handleFirestoreError(error, operationType, path);
    } catch (wrapped) {
      setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  // Helper to claim membership document for an invited staff member
  const claimStaffMembership = async (firebaseUser: User, invite: StaffInvite): Promise<boolean> => {
    const memberRef = doc(db, `users/${invite.ownerId}/members`, firebaseUser.uid);
    try {
      const existingMember = await getDoc(memberRef);
      if (!existingMember.exists()) {
        await setDoc(memberRef, {
          ownerId: invite.ownerId,
          memberUid: firebaseUser.uid,
          inviteId: invite.id,
          staffEmail: (firebaseUser.email || invite.staffEmail).toLowerCase(),
          staffName: clip(invite.staffName, 120, 'Karyawan'),
          role: invite.role,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (existingMember.data()?.active !== true) {
        return false;
      }

      if (!invite.linkedUid) {
        await updateDoc(doc(db, 'staffDirectory', invite.id), {
          linkedUid: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });
      }
      return true;
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${invite.ownerId}/members/${firebaseUser.uid}`);
      return false;
    }
  };

  // 1. Subscribe to Firebase Authentication & Resolve Owner vs Invited Staff Workspace
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setStaffPreviewMode(false);
      if (!firebaseUser) {
        setState(EMPTY_STATE);
        setOnboardingCompleted(false);
        setAccountMode('owner');
        setWorkspaceOwnerId(null);
        setActiveStaffProfile(null);
        setAvailableStaffInvites([]);
        setOwnerStaffList([]);
        setCloudLoading(false);
        setAuthReady(true);
        return;
      }

      setCloudLoading(true);
      const emailLower = (firebaseUser.email || '').toLowerCase();

      try {
        // Check in parallel: (a) does user have their own workspace? (b) is user invited as active staff?
        const [ownDocSnap, invitesSnap] = await Promise.all([
          getDoc(doc(db, 'users', firebaseUser.uid)),
          emailLower
            ? getDocs(
                query(
                  collection(db, 'staffDirectory'),
                  where('staffEmail', '==', emailLower),
                  limit(10)
                )
              )
            : Promise.resolve(null),
        ]);

        const matchedInvites: StaffInvite[] = invitesSnap
          ? invitesSnap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  ownerId: String(data.ownerId ?? ''),
                  staffEmail: String(data.staffEmail ?? ''),
                  staffName: String(data.staffName ?? ''),
                  role: (data.role as StaffRole) ?? 'kasir',
                  active: Boolean(data.active),
                  outletName: String(data.outletName ?? ''),
                  linkedUid: String(data.linkedUid ?? ''),
                };
              })
              .filter((inv) => inv.active && inv.ownerId !== firebaseUser.uid)
          : [];

        setAvailableStaffInvites(matchedInvites);

        const ownsWorkspace = ownDocSnap.exists() && Boolean(ownDocSnap.data()?.onboardingCompleted);

        // If user does NOT own a workspace yet AND has an active staff invite, land directly in Staff Workspace!
        if (!ownsWorkspace && matchedInvites.length > 0) {
          const invite = matchedInvites[0];
          const claimed = await claimStaffMembership(firebaseUser, invite);
          if (claimed) {
            setAccountMode('staff');
            setActiveStaffProfile({ ...invite, linkedUid: firebaseUser.uid });
            setWorkspaceOwnerId(invite.ownerId);
            setOnboardingCompleted(true);
            setAuthReady(true);
            return;
          }
        }

        // Default to Owner workspace
        setAccountMode('owner');
        setActiveStaffProfile(null);
        setWorkspaceOwnerId(firebaseUser.uid);
        setOnboardingCompleted(ownsWorkspace);
      } catch (error) {
        reportError(error, OperationType.GET, `users/${firebaseUser.uid}`);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // 2. Attach bounded, owner-scoped Firestore listeners based on accountMode ('owner' vs 'staff')
  useEffect(() => {
    if (!authReady || !user || !workspaceOwnerId) return;
    const ownerUid = workspaceOwnerId;
    const isOwnerSession = accountMode === 'owner' && ownerUid === user.uid;

    setCloudLoading(true);
    let rootLoaded = !isOwnerSession; // Staff doesn't read private /users/{ownerUid} root PII doc
    let branchesLoaded = false;

    const markReady = () => {
      if (rootLoaded && branchesLoaded) {
        setCloudLoading(false);
      }
    };

    const unsubscribers: (() => void)[] = [];

    // Owner-only listeners: root workspace doc + staffDirectory roster
    if (isOwnerSession) {
      const userDocPath = `users/${ownerUid}`;
      unsubscribers.push(
        onSnapshot(
          doc(db, 'users', ownerUid),
          (snap) => {
            rootLoaded = true;
            if (snap.exists()) {
              const data = snap.data();
              setOnboardingCompleted(Boolean(data.onboardingCompleted));
              setState((prev) => ({
                ...prev,
                activeBranchId:
                  typeof data.activeBranchId === 'string'
                    ? data.activeBranchId
                    : prev.activeBranchId,
                loyalty:
                  data.loyalty && Array.isArray(data.loyalty.tiers)
                    ? (data.loyalty as LoyaltyConfig)
                    : DEFAULT_LOYALTY,
              }));
            } else {
              setOnboardingCompleted(false);
            }
            markReady();
          },
          (error) => reportError(error, OperationType.GET, userDocPath)
        )
      );

      // Owner's invited staff roster
      const staffPath = 'staffDirectory';
      unsubscribers.push(
        onSnapshot(
          query(collection(db, staffPath), where('ownerId', '==', ownerUid), limit(50)),
          (snap) => {
            const list: StaffInvite[] = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ownerId: String(data.ownerId ?? ownerUid),
                staffEmail: String(data.staffEmail ?? ''),
                staffName: String(data.staffName ?? ''),
                role: (data.role as StaffRole) ?? 'kasir',
                active: Boolean(data.active),
                outletName: String(data.outletName ?? ''),
                linkedUid: String(data.linkedUid ?? ''),
              };
            });
            setOwnerStaffList(list.sort((a, b) => a.staffName.localeCompare(b.staffName)));
          },
          (error) => reportError(error, OperationType.LIST, staffPath)
        )
      );
    }

    const sub = <T,>(
      name: (typeof SUBCOLLECTIONS)[number],
      maxDocs: number,
      mapper: (id: string, data: Record<string, unknown>) => T,
      apply: (items: T[]) => void
    ) => {
      const colPath = `users/${ownerUid}/${name}`;
      const q = query(collection(db, colPath), where('ownerId', '==', ownerUid), limit(maxDocs));
      unsubscribers.push(
        onSnapshot(
          q,
          (snap) => {
            const list = snap.docs.map((d) => mapper(d.id, d.data() as Record<string, unknown>));
            apply(list);
            if (name === 'branches') {
              branchesLoaded = true;
              markReady();
            }
          },
          (error) => reportError(error, OperationType.LIST, colPath)
        )
      );
    };

    // Operational collections (accessible to BOTH Owner and Active Staff)
    sub<Branch>(
      'branches',
      20,
      (id, d) => ({
        id,
        name: String(d.name ?? ''),
        address: String(d.address ?? ''),
        initialCapital: Number(d.initialCapital ?? 0),
        dailyFixedCost: Number(d.dailyFixedCost ?? 0),
        dailyRevenueTarget: Number(d.dailyRevenueTarget ?? 0),
        bankAccount: String(d.bankAccount ?? ''),
      }),
      (branches) =>
        setState((prev) => ({
          ...prev,
          branches,
          activeBranchId: branches.some((b) => b.id === prev.activeBranchId)
            ? prev.activeBranchId
            : branches[0]?.id ?? '',
        }))
    );

    sub<Product>(
      'products',
      300,
      (id, d) => ({
        id,
        sku: String(d.sku ?? ''),
        name: String(d.name ?? ''),
        category: String(d.category ?? ''),
        type: (d.type as Product['type']) ?? 'raw',
        unit: String(d.unit ?? 'pcs'),
        stock: d.stock === null || d.stock === undefined ? null : Number(d.stock),
        minThreshold: Number(d.minThreshold ?? 0),
        hpp: Number(d.hpp ?? 0),
        price: Number(d.price ?? 0),
        batchYield: Number(d.batchYield ?? 1),
        recipe: Array.isArray(d.recipe) ? (d.recipe as RecipeIngredient[]) : [],
        updatedAt: tsToIso(d.updatedAt),
        branchId: String(d.branchId ?? ''),
      }),
      (products) =>
        setState((prev) => ({
          ...prev,
          products: products.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        }))
    );

    sub<SaleTransaction>(
      'sales',
      250,
      (id, d) => ({
        id,
        invoiceNo: String(d.invoiceNo ?? ''),
        date: String(d.date ?? ''),
        branchId: String(d.branchId ?? ''),
        cashier: String(d.cashier ?? ''),
        shift: (d.shift as SaleTransaction['shift']) ?? 'Pagi',
        channel: (d.channel as SaleTransaction['channel']) ?? 'Offline',
        tableLabel: d.tableLabel ? String(d.tableLabel) : undefined,
        paymentMethod: (d.paymentMethod as SaleTransaction['paymentMethod']) ?? 'Tunai',
        customerId: d.customerId ? String(d.customerId) : undefined,
        customerName: String(d.customerName ?? 'Tamu'),
        items: Array.isArray(d.items) ? (d.items as SaleTransaction['items']) : [],
        subtotal: Number(d.subtotal ?? 0),
        discount: Number(d.discount ?? 0),
        channelFee: Number(d.channelFee ?? 0),
        total: Number(d.total ?? 0),
        totalHpp: Number(d.totalHpp ?? 0),
        paidAmount: Number(d.paidAmount ?? 0),
        status: (d.status as SaleTransaction['status']) ?? 'Lunas',
        note: d.note ? String(d.note) : undefined,
      }),
      (sales) =>
        setState((prev) => ({
          ...prev,
          sales: sales.sort((a, b) => b.date.localeCompare(a.date)),
        }))
    );

    sub<KitchenTicket>(
      'kitchenTickets',
      120,
      (id, d) => ({
        id,
        invoiceNo: String(d.invoiceNo ?? ''),
        branchId: String(d.branchId ?? ''),
        createdAt: String(d.createdAtIso ?? tsToIso(d.createdAt)),
        channel: (d.channel as KitchenTicket['channel']) ?? 'Offline',
        tableLabel: String(d.tableLabel ?? 'Takeaway'),
        customerName: String(d.customerName ?? 'Tamu'),
        items: Array.isArray(d.items) ? (d.items as KitchenTicket['items']) : [],
        status: (d.status as KitchenStatus) ?? 'baru',
        priority: (d.priority as KitchenTicket['priority']) ?? 'normal',
      }),
      (kitchenTickets) =>
        setState((prev) => ({
          ...prev,
          kitchenTickets: kitchenTickets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        }))
    );

    sub<DiningTable>(
      'tables',
      50,
      (id, d) => ({
        id,
        number: String(d.number ?? ''),
        capacity: Number(d.capacity ?? 2),
        zone: (d.zone as DiningTable['zone']) ?? 'Indoor',
        status: (d.status as TableStatus) ?? 'kosong',
        guestName: d.guestName ? String(d.guestName) : undefined,
        activeInvoice: d.activeInvoice ? String(d.activeInvoice) : undefined,
        occupiedSince: d.occupiedSince ? String(d.occupiedSince) : undefined,
      }),
      (tables) =>
        setState((prev) => ({
          ...prev,
          tables: tables.sort((a, b) => a.number.localeCompare(b.number, 'id', { numeric: true })),
        }))
    );

    sub<WasteLog>(
      'wasteLogs',
      150,
      (id, d) => ({
        id,
        date: String(d.date ?? ''),
        branchId: String(d.branchId ?? ''),
        productId: String(d.productId ?? ''),
        productName: String(d.productName ?? ''),
        qty: Number(d.qty ?? 0),
        unit: String(d.unit ?? 'pcs'),
        lossValue: Number(d.lossValue ?? 0),
        reason: (d.reason as WasteLog['reason']) ?? 'Basi / Kedaluwarsa',
        note: d.note ? String(d.note) : undefined,
      }),
      (wasteLogs) =>
        setState((prev) => ({
          ...prev,
          wasteLogs: wasteLogs.sort((a, b) => b.date.localeCompare(a.date)),
        }))
    );

    sub<ShiftRecord>(
      'shifts',
      100,
      (id, d) => ({
        id,
        branchId: String(d.branchId ?? ''),
        cashier: String(d.cashier ?? ''),
        shiftName: (d.shiftName as ShiftRecord['shiftName']) ?? 'Pagi',
        openedAt: String(d.openedAt ?? ''),
        closedAt: d.closedAt ? String(d.closedAt) : undefined,
        openingCash: Number(d.openingCash ?? 0),
        expectedCash: Number(d.expectedCash ?? 0),
        actualCash:
          d.actualCash === null || d.actualCash === undefined ? undefined : Number(d.actualCash),
        nonCashSales: Number(d.nonCashSales ?? 0),
        cashSales: Number(d.cashSales ?? 0),
        transactionCount: Number(d.transactionCount ?? 0),
        status: (d.status as ShiftRecord['status']) ?? 'Aktif',
        notes: d.notes ? String(d.notes) : undefined,
      }),
      (shifts) =>
        setState((prev) => ({
          ...prev,
          shifts: shifts.sort((a, b) => b.openedAt.localeCompare(a.openedAt)),
        }))
    );

    // Strictly Owner-Only financial & PII collections (NEVER subscribed in Staff mode!)
    if (isOwnerSession) {
      sub<Customer>(
        'customers',
        200,
        (id, d) => ({
          id,
          name: String(d.name ?? ''),
          phone: String(d.phone ?? ''),
          email: String(d.email ?? ''),
          totalSpent: Number(d.totalSpent ?? 0),
          unsyncedSpent: Number(d.unsyncedSpent ?? 0),
          orderCount: Number(d.orderCount ?? 0),
          lastOrderDate: String(d.lastOrderDate ?? ''),
          notes: d.notes ? String(d.notes) : undefined,
        }),
        (customers) =>
          setState((prev) => ({
            ...prev,
            customers: customers.sort((a, b) => b.totalSpent - a.totalSpent),
          }))
      );

      sub<Supplier>(
        'suppliers',
        100,
        (id, d) => ({
          id,
          name: String(d.name ?? ''),
          contactPerson: String(d.contactPerson ?? ''),
          phone: String(d.phone ?? ''),
          category: String(d.category ?? ''),
          totalPurchased: Number(d.totalPurchased ?? 0),
          outstandingDebt: Number(d.outstandingDebt ?? 0),
          lastSupplyDate: String(d.lastSupplyDate ?? ''),
        }),
        (suppliers) =>
          setState((prev) => ({
            ...prev,
            suppliers: suppliers.sort((a, b) => a.name.localeCompare(b.name)),
          }))
      );

      sub<CashflowEntry>(
        'cashflow',
        300,
        (id, d) => ({
          id,
          date: String(d.date ?? ''),
          branchId: String(d.branchId ?? ''),
          type: (d.type as CashflowEntry['type']) ?? 'expense',
          category: String(d.category ?? ''),
          description: String(d.description ?? ''),
          account: (d.account as AccountSource) ?? 'Tunai',
          toAccount: d.toAccount ? (d.toAccount as AccountSource) : undefined,
          amount: Number(d.amount ?? 0),
          referenceId: d.referenceId ? String(d.referenceId) : undefined,
        }),
        (cashflow) =>
          setState((prev) => ({
            ...prev,
            cashflow: cashflow.sort((a, b) => b.date.localeCompare(a.date)),
          }))
      );

      sub<DebtItem>(
        'debts',
        100,
        (id, d) => ({
          id,
          creditor: String(d.creditor ?? ''),
          description: String(d.description ?? ''),
          amount: Number(d.amount ?? 0),
          dueDate: String(d.dueDate ?? ''),
          status: (d.status as DebtItem['status']) ?? 'Belum Lunas',
        }),
        (debts) =>
          setState((prev) => ({
            ...prev,
            debts: debts.sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
          }))
      );

      sub<FixedAsset>(
        'assets',
        100,
        (id, d) => ({
          id,
          name: String(d.name ?? ''),
          category: String(d.category ?? ''),
          purchaseDate: String(d.purchaseDate ?? ''),
          value: Number(d.value ?? 0),
          depreciationPerMonth: Number(d.depreciationPerMonth ?? 0),
        }),
        (assets) =>
          setState((prev) => ({
            ...prev,
            assets: assets.sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate)),
          }))
      );
    } else {
      setState((prev) => ({
        ...prev,
        customers: [],
        suppliers: [],
        cashflow: [],
        debts: [],
        assets: [],
      }));
    }

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, user, workspaceOwnerId, accountMode]);

  const ownerId = workspaceOwnerId || user?.uid || '';

  // Staff RBAC Management (Owner Only)
  const inviteStaff = async (input: {
    staffName: string;
    staffEmail: string;
    role: StaffRole;
  }) => {
    if (!user || accountMode !== 'owner') return;
    const id = makeId('stf');
    const normalizedEmail = input.staffEmail.trim().toLowerCase();
    if (!normalizedEmail || !input.staffName.trim()) return;
    const path = `staffDirectory/${id}`;
    try {
      await setDoc(doc(db, 'staffDirectory', id), {
        ownerId: user.uid,
        staffEmail: clip(normalizedEmail, 160),
        staffName: clip(input.staffName, 120, 'Karyawan'),
        role: input.role,
        active: true,
        outletName: clip(activeBranch.name, 120, 'Outlet Utama'),
        linkedUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      reportError(error, OperationType.CREATE, path);
    }
  };

  const updateStaffInvite = async (
    invite: StaffInvite,
    patch: { staffName?: string; role?: StaffRole; active?: boolean }
  ) => {
    if (!user || accountMode !== 'owner') return;
    const nextName = clip(patch.staffName ?? invite.staffName, 120, 'Karyawan');
    const nextRole = patch.role ?? invite.role;
    const nextActive = patch.active ?? invite.active;

    const batch = writeBatch(db);
    batch.update(doc(db, 'staffDirectory', invite.id), {
      staffName: nextName,
      role: nextRole,
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
    if (invite.linkedUid) {
      batch.update(doc(db, `users/${user.uid}/members`, invite.linkedUid), {
        staffName: nextName,
        role: nextRole,
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      reportError(error, OperationType.UPDATE, `staffDirectory/${invite.id}`);
    }
  };

  const deleteStaffInvite = async (invite: StaffInvite) => {
    if (!user || accountMode !== 'owner') return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'staffDirectory', invite.id));
    if (invite.linkedUid) {
      batch.delete(doc(db, `users/${user.uid}/members`, invite.linkedUid));
    }
    try {
      await batch.commit();
    } catch (error) {
      reportError(error, OperationType.DELETE, `staffDirectory/${invite.id}`);
    }
  };

  const enterStaffWorkspace = async (invite: StaffInvite) => {
    if (!user) return;
    setCloudBusy(true);
    try {
      const ok = await claimStaffMembership(user, invite);
      if (ok) {
        setState(EMPTY_STATE);
        setAccountMode('staff');
        setActiveStaffProfile({ ...invite, linkedUid: user.uid });
        setWorkspaceOwnerId(invite.ownerId);
        setOnboardingCompleted(true);
      }
    } finally {
      setCloudBusy(false);
    }
  };

  const exitToOwnerWorkspace = () => {
    if (!user) return;
    setStaffPreviewMode(false);
    setState(EMPTY_STATE);
    setAccountMode('owner');
    setActiveStaffProfile(null);
    setWorkspaceOwnerId(user.uid);
  };

  const setStaffPreview = (enabled: boolean, role?: StaffRole) => {
    if (role) setStaffPreviewRole(role);
    setStaffPreviewMode(enabled);
  };

  // Clear all existing subcollections for current owner in chunked batches
  const clearAllSubcollections = async (uid: string) => {
    const refsToDelete: ReturnType<typeof doc>[] = [];
    for (const colName of SUBCOLLECTIONS) {
      const colPath = `users/${uid}/${colName}`;
      try {
        const snap = await getDocs(
          query(collection(db, colPath), where('ownerId', '==', uid), limit(500))
        );
        snap.docs.forEach((d) => refsToDelete.push(d.ref));
      } catch (error) {
        reportError(error, OperationType.LIST, colPath);
        return;
      }
    }
    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      refsToDelete.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      try {
        await batch.commit();
      } catch (error) {
        reportError(error, OperationType.DELETE, `users/${uid}`);
        return;
      }
    }
  };

  const upsertWorkspaceRoot = async (
    uid: string,
    activeBranchId: string,
    loyalty: LoyaltyConfig
  ) => {
    const displayName = clip(
      user?.displayName || user?.email?.split('@')[0],
      120,
      'Pemilik Usaha'
    );
    const email = clip(user?.email, 160, '');
    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        await updateDoc(userRef, {
          displayName,
          activeBranchId: clip(activeBranchId, 128),
          loyalty,
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userRef, {
          ownerId: uid,
          email,
          displayName,
          activeBranchId: clip(activeBranchId, 128),
          loyalty,
          onboardingCompleted: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${uid}`);
    }
  };

  const initializeEmptyBusiness = async (input: EmptyBusinessInput) => {
    if (!user) return;
    const uid = user.uid;
    setCloudBusy(true);
    try {
      await clearAllSubcollections(uid);

      const branchId = makeId('br');
      await upsertWorkspaceRoot(uid, branchId, DEFAULT_LOYALTY);

      const batch = writeBatch(db);
      batch.set(doc(db, `users/${uid}/branches`, branchId), {
        ownerId: uid,
        name: clip(input.name, 120, 'Outlet Utama'),
        address: clip(input.address, 240, ''),
        initialCapital: nonNeg(input.initialCapital),
        dailyFixedCost: nonNeg(input.dailyFixedCost),
        dailyRevenueTarget: nonNeg(input.dailyRevenueTarget),
        bankAccount: clip(input.bankAccount, 120, ''),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const defaultTables: { id: string; number: string; capacity: number; zone: DiningTable['zone'] }[] = [
        { id: 'tbl-01', number: 'Meja 01', capacity: 2, zone: 'Indoor' },
        { id: 'tbl-02', number: 'Meja 02', capacity: 4, zone: 'Indoor' },
        { id: 'tbl-03', number: 'Meja 03', capacity: 4, zone: 'Indoor' },
        { id: 'tbl-04', number: 'Meja 04', capacity: 6, zone: 'Indoor' },
        { id: 'tbl-05', number: 'Meja 05', capacity: 2, zone: 'Outdoor' },
        { id: 'tbl-06', number: 'Bar 01', capacity: 2, zone: 'Bar' },
      ];

      defaultTables.forEach((t) => {
        batch.set(doc(db, `users/${uid}/tables`, t.id), {
          ownerId: uid,
          number: t.number,
          capacity: t.capacity,
          zone: t.zone,
          status: 'kosong',
          guestName: '',
          activeInvoice: '',
          occupiedSince: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      setAccountMode('owner');
      setWorkspaceOwnerId(uid);
      setOnboardingCompleted(true);
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${uid}/branches`);
    } finally {
      setCloudBusy(false);
    }
  };

  const loadDemoData = async () => {
    if (!user) return;
    const uid = user.uid;
    setCloudBusy(true);
    try {
      await clearAllSubcollections(uid);
      await upsertWorkspaceRoot(uid, SEED_DATA.activeBranchId, SEED_DATA.loyalty);

      const batch1 = writeBatch(db);
      SEED_DATA.branches.forEach((b) => {
        batch1.set(doc(db, `users/${uid}/branches`, b.id), {
          ownerId: uid,
          name: clip(b.name, 120),
          address: clip(b.address, 240),
          initialCapital: nonNeg(b.initialCapital),
          dailyFixedCost: nonNeg(b.dailyFixedCost),
          dailyRevenueTarget: nonNeg(b.dailyRevenueTarget),
          bankAccount: clip(b.bankAccount, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.tables.forEach((t) => {
        batch1.set(doc(db, `users/${uid}/tables`, t.id), {
          ownerId: uid,
          number: clip(t.number, 40),
          capacity: Math.max(1, Math.min(100, t.capacity)),
          zone: t.zone,
          status: t.status,
          guestName: clip(t.guestName, 120),
          activeInvoice: clip(t.activeInvoice, 64),
          occupiedSince: clip(t.occupiedSince, 32),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.customers.forEach((c) => {
        batch1.set(doc(db, `users/${uid}/customers`, c.id), {
          ownerId: uid,
          name: clip(c.name, 120),
          phone: clip(c.phone, 40),
          email: clip(c.email, 160),
          totalSpent: nonNeg(c.totalSpent),
          unsyncedSpent: nonNeg(c.unsyncedSpent),
          orderCount: nonNeg(c.orderCount),
          lastOrderDate: clip(c.lastOrderDate, 64),
          notes: clip(c.notes, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.suppliers.forEach((s) => {
        batch1.set(doc(db, `users/${uid}/suppliers`, s.id), {
          ownerId: uid,
          name: clip(s.name, 120),
          contactPerson: clip(s.contactPerson, 120),
          phone: clip(s.phone, 40),
          category: clip(s.category, 80),
          totalPurchased: nonNeg(s.totalPurchased),
          outstandingDebt: nonNeg(s.outstandingDebt),
          lastSupplyDate: clip(s.lastSupplyDate, 64),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.debts.forEach((d) => {
        batch1.set(doc(db, `users/${uid}/debts`, d.id), {
          ownerId: uid,
          creditor: clip(d.creditor, 120),
          description: clip(d.description, 300),
          amount: nonNeg(d.amount),
          dueDate: clip(d.dueDate, 32),
          status: d.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.assets.forEach((a) => {
        batch1.set(doc(db, `users/${uid}/assets`, a.id), {
          ownerId: uid,
          name: clip(a.name, 120),
          category: clip(a.category, 80),
          purchaseDate: clip(a.purchaseDate, 32),
          value: nonNeg(a.value),
          depreciationPerMonth: nonNeg(a.depreciationPerMonth),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch1.commit();

      const batch2 = writeBatch(db);
      SEED_DATA.products.forEach((p) => {
        batch2.set(doc(db, `users/${uid}/products`, p.id), {
          ownerId: uid,
          sku: clip(p.sku, 64, 'SKU'),
          name: clip(p.name, 140),
          category: clip(p.category, 80, 'Umum'),
          type: p.type,
          unit: clip(p.unit, 32, 'pcs'),
          stock: p.stock === null ? null : nonNeg(p.stock),
          minThreshold: nonNeg(p.minThreshold),
          hpp: nonNeg(p.hpp),
          price: nonNeg(p.price),
          batchYield: nonNeg(p.batchYield ?? 1),
          recipe: (p.recipe ?? []).slice(0, 30),
          branchId: p.branchId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.sales.forEach((s) => {
        batch2.set(doc(db, `users/${uid}/sales`, s.id), {
          ownerId: uid,
          invoiceNo: clip(s.invoiceNo, 64),
          date: clip(s.date, 64),
          branchId: s.branchId,
          cashier: clip(s.cashier, 100),
          shift: s.shift,
          channel: s.channel,
          tableLabel: clip(s.tableLabel, 64),
          paymentMethod: s.paymentMethod,
          customerId: clip(s.customerId, 128),
          customerName: clip(s.customerName, 120, 'Tamu'),
          items: s.items.slice(0, 50),
          subtotal: nonNeg(s.subtotal),
          discount: nonNeg(s.discount),
          channelFee: nonNeg(s.channelFee),
          total: nonNeg(s.total),
          totalHpp: nonNeg(s.totalHpp),
          paidAmount: nonNeg(s.paidAmount),
          status: s.status,
          note: clip(s.note, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.kitchenTickets.forEach((k) => {
        batch2.set(doc(db, `users/${uid}/kitchenTickets`, k.id), {
          ownerId: uid,
          invoiceNo: clip(k.invoiceNo, 64),
          branchId: k.branchId,
          createdAtIso: clip(k.createdAt, 64),
          channel: k.channel,
          tableLabel: clip(k.tableLabel, 64, 'Takeaway'),
          customerName: clip(k.customerName, 120, 'Tamu'),
          items: k.items.slice(0, 50),
          status: k.status,
          priority: k.priority,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.wasteLogs.forEach((w) => {
        batch2.set(doc(db, `users/${uid}/wasteLogs`, w.id), {
          ownerId: uid,
          date: clip(w.date, 32),
          branchId: w.branchId,
          productId: w.productId,
          productName: clip(w.productName, 140),
          qty: Math.max(0.001, nonNeg(w.qty)),
          unit: clip(w.unit, 32, 'pcs'),
          lossValue: nonNeg(w.lossValue),
          reason: w.reason,
          note: clip(w.note, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.cashflow.forEach((cf) => {
        batch2.set(doc(db, `users/${uid}/cashflow`, cf.id), {
          ownerId: uid,
          date: clip(cf.date, 32),
          branchId: cf.branchId,
          type: cf.type,
          category: clip(cf.category, 80, 'Umum'),
          description: clip(cf.description, 300, 'Catatan'),
          account: cf.account,
          toAccount: cf.toAccount ?? '',
          amount: nonNeg(cf.amount),
          referenceId: clip(cf.referenceId, 128),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_DATA.shifts.forEach((sh) => {
        batch2.set(doc(db, `users/${uid}/shifts`, sh.id), {
          ownerId: uid,
          branchId: sh.branchId,
          cashier: clip(sh.cashier, 100),
          shiftName: sh.shiftName,
          openedAt: clip(sh.openedAt, 64),
          closedAt: clip(sh.closedAt, 64),
          openingCash: nonNeg(sh.openingCash),
          expectedCash: nonNeg(sh.expectedCash),
          actualCash: sh.actualCash === undefined ? null : nonNeg(sh.actualCash),
          nonCashSales: nonNeg(sh.nonCashSales),
          cashSales: nonNeg(sh.cashSales),
          transactionCount: nonNeg(sh.transactionCount),
          status: sh.status,
          notes: clip(sh.notes, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch2.commit();
      setAccountMode('owner');
      setWorkspaceOwnerId(uid);
      setOnboardingCompleted(true);
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${uid}`);
    } finally {
      setCloudBusy(false);
    }
  };

  const importMentaiGooReports = async (
    customDataset?: ParsedMentaiGooDataset
  ): Promise<ParsedMentaiGooDataset | null> => {
    if (!user) return null;
    const uid = user.uid;
    setCloudBusy(true);
    try {
      const dataset = customDataset ?? (await loadUploadedMentaiGooReports());
      await clearAllSubcollections(uid);
      await upsertWorkspaceRoot(uid, dataset.branch.id, DEFAULT_LOYALTY);

      const batch1 = writeBatch(db);
      const b = dataset.branch;
      batch1.set(doc(db, `users/${uid}/branches`, b.id), {
        ownerId: uid,
        name: clip(b.name, 120, 'Mentai Goo'),
        address: clip(b.address, 240),
        initialCapital: nonNeg(b.initialCapital),
        dailyFixedCost: nonNeg(b.dailyFixedCost),
        dailyRevenueTarget: nonNeg(b.dailyRevenueTarget),
        bankAccount: clip(b.bankAccount, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      dataset.tables.forEach((t) => {
        batch1.set(doc(db, `users/${uid}/tables`, t.id), {
          ownerId: uid,
          number: clip(t.number, 40),
          capacity: Math.max(1, Math.min(100, t.capacity)),
          zone: t.zone,
          status: t.status,
          guestName: clip(t.guestName, 120),
          activeInvoice: clip(t.activeInvoice, 64),
          occupiedSince: clip(t.occupiedSince, 32),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      dataset.customers.forEach((c) => {
        batch1.set(doc(db, `users/${uid}/customers`, c.id), {
          ownerId: uid,
          name: clip(c.name, 120, 'Pelanggan'),
          phone: clip(c.phone, 40),
          email: clip(c.email, 160),
          totalSpent: nonNeg(c.totalSpent),
          unsyncedSpent: nonNeg(c.unsyncedSpent),
          orderCount: nonNeg(c.orderCount),
          lastOrderDate: clip(c.lastOrderDate, 64),
          notes: clip(c.notes, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      dataset.suppliers.forEach((s) => {
        batch1.set(doc(db, `users/${uid}/suppliers`, s.id), {
          ownerId: uid,
          name: clip(s.name, 120, 'Supplier'),
          contactPerson: clip(s.contactPerson, 120),
          phone: clip(s.phone, 40),
          category: clip(s.category, 80),
          totalPurchased: nonNeg(s.totalPurchased),
          outstandingDebt: nonNeg(s.outstandingDebt),
          lastSupplyDate: clip(s.lastSupplyDate, 64),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      dataset.debts.forEach((d) => {
        batch1.set(doc(db, `users/${uid}/debts`, d.id), {
          ownerId: uid,
          creditor: clip(d.creditor, 120),
          description: clip(d.description, 300),
          amount: nonNeg(d.amount),
          dueDate: clip(d.dueDate, 32),
          status: d.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      dataset.assets.forEach((a) => {
        batch1.set(doc(db, `users/${uid}/assets`, a.id), {
          ownerId: uid,
          name: clip(a.name, 120),
          category: clip(a.category, 80),
          purchaseDate: clip(a.purchaseDate, 32),
          value: nonNeg(a.value),
          depreciationPerMonth: nonNeg(a.depreciationPerMonth),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch1.commit();

      const pendingOps: Array<() => { ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

      dataset.products.forEach((p) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/products`, p.id),
          data: {
            ownerId: uid,
            sku: clip(p.sku, 64, 'SKU'),
            name: clip(p.name, 140, 'Produk'),
            category: clip(p.category, 80, 'Umum'),
            type: p.type,
            unit: clip(p.unit, 32, 'pcs'),
            stock: p.stock === null ? null : nonNeg(p.stock),
            minThreshold: nonNeg(p.minThreshold),
            hpp: nonNeg(p.hpp),
            price: nonNeg(p.price),
            batchYield: nonNeg(p.batchYield ?? 1),
            recipe: (p.recipe ?? []).slice(0, 30),
            branchId: p.branchId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      dataset.sales.forEach((s) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/sales`, s.id),
          data: {
            ownerId: uid,
            invoiceNo: clip(s.invoiceNo, 64),
            date: clip(s.date, 64),
            branchId: s.branchId,
            cashier: clip(s.cashier, 100, 'Kasir'),
            shift: s.shift,
            channel: s.channel,
            tableLabel: clip(s.tableLabel, 64),
            paymentMethod: s.paymentMethod,
            customerId: clip(s.customerId, 128),
            customerName: clip(s.customerName, 120, 'Tamu'),
            items: s.items.slice(0, 50),
            subtotal: nonNeg(s.subtotal),
            discount: nonNeg(s.discount),
            channelFee: nonNeg(s.channelFee),
            total: nonNeg(s.total),
            totalHpp: nonNeg(s.totalHpp),
            paidAmount: nonNeg(s.paidAmount),
            status: s.status,
            note: clip(s.note, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      dataset.wasteLogs.forEach((w) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/wasteLogs`, w.id),
          data: {
            ownerId: uid,
            date: clip(w.date, 32),
            branchId: w.branchId,
            productId: w.productId,
            productName: clip(w.productName, 140),
            qty: Math.max(0.001, nonNeg(w.qty)),
            unit: clip(w.unit, 32, 'pcs'),
            lossValue: nonNeg(w.lossValue),
            reason: w.reason,
            note: clip(w.note, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      dataset.cashflow.forEach((cf) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/cashflow`, cf.id),
          data: {
            ownerId: uid,
            date: clip(cf.date, 32),
            branchId: cf.branchId,
            type: cf.type,
            category: clip(cf.category, 80, 'Umum'),
            description: clip(cf.description, 300, 'Catatan'),
            account: cf.account,
            toAccount: cf.toAccount ?? '',
            amount: nonNeg(cf.amount),
            referenceId: clip(cf.referenceId, 128),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      dataset.shifts.forEach((sh) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/shifts`, sh.id),
          data: {
            ownerId: uid,
            branchId: sh.branchId,
            cashier: clip(sh.cashier, 100, 'Kasir'),
            shiftName: sh.shiftName,
            openedAt: clip(sh.openedAt, 64),
            closedAt: clip(sh.closedAt, 64),
            openingCash: nonNeg(sh.openingCash),
            expectedCash: nonNeg(sh.expectedCash),
            actualCash: sh.actualCash === undefined ? null : nonNeg(sh.actualCash),
            nonCashSales: nonNeg(sh.nonCashSales),
            cashSales: nonNeg(sh.cashSales),
            transactionCount: nonNeg(sh.transactionCount),
            status: sh.status,
            notes: clip(sh.notes, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      for (let i = 0; i < pendingOps.length; i += 350) {
        const chunkBatch = writeBatch(db);
        pendingOps.slice(i, i + 350).forEach((build) => {
          const { ref, data } = build();
          chunkBatch.set(ref, data);
        });
        await chunkBatch.commit();
      }

      setAccountMode('owner');
      setWorkspaceOwnerId(uid);
      setOnboardingCompleted(true);
      return dataset;
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${uid}`);
      return null;
    } finally {
      setCloudBusy(false);
    }
  };

  // Multi-month JSON Importer (built for Antigravity-formatted reports — Merge or Replace)
  const importJsonReportBundle = async (
    bundle: KasirLokaImportBundle,
    mode: 'merge' | 'replace'
  ): Promise<{ products: number; sales: number; cashflow: number } | null> => {
    if (!user || accountMode !== 'owner') return null;
    const uid = user.uid;
    const targetBranchId = activeBranch.id;
    if (!targetBranchId || targetBranchId === 'default') return null;

    setCloudBusy(true);
    try {
      if (mode === 'replace') {
        const colsToClear = ['products', 'sales', 'cashflow', 'debts', 'wasteLogs', 'shifts'] as const;
        const refs: ReturnType<typeof doc>[] = [];
        for (const c of colsToClear) {
          const snap = await getDocs(
            query(collection(db, `users/${uid}/${c}`), where('ownerId', '==', uid), limit(500))
          );
          snap.docs.forEach((d) => refs.push(d.ref));
        }
        for (let i = 0; i < refs.length; i += 400) {
          const delBatch = writeBatch(db);
          refs.slice(i, i + 400).forEach((r) => delBatch.delete(r));
          await delBatch.commit();
        }
      }

      const pendingOps: Array<() => { ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

      bundle.products.forEach((p) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/products`, p.id),
          data: {
            ownerId: uid,
            sku: clip(p.sku, 64, 'SKU'),
            name: clip(p.name, 140, 'Produk'),
            category: clip(p.category, 80, 'Umum'),
            type: p.type,
            unit: clip(p.unit, 32, 'pcs'),
            stock: p.stock === null ? null : nonNeg(p.stock),
            minThreshold: nonNeg(p.minThreshold),
            hpp: nonNeg(p.hpp),
            price: nonNeg(p.price),
            batchYield: nonNeg(p.batchYield ?? 1),
            recipe: (p.recipe ?? []).slice(0, 30),
            branchId: targetBranchId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      bundle.sales.forEach((s) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/sales`, s.id),
          data: {
            ownerId: uid,
            invoiceNo: clip(s.invoiceNo, 64),
            date: clip(s.date, 64),
            branchId: targetBranchId,
            cashier: clip(s.cashier, 100, 'Kasir'),
            shift: s.shift,
            channel: s.channel,
            tableLabel: clip(s.tableLabel, 64),
            paymentMethod: s.paymentMethod,
            customerId: clip(s.customerId, 128),
            customerName: clip(s.customerName, 120, 'Tamu'),
            items: s.items.slice(0, 50),
            subtotal: nonNeg(s.subtotal),
            discount: nonNeg(s.discount),
            channelFee: nonNeg(s.channelFee),
            total: nonNeg(s.total),
            totalHpp: nonNeg(s.totalHpp),
            paidAmount: nonNeg(s.paidAmount),
            status: s.status,
            note: clip(s.note, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      bundle.cashflow.forEach((cf) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/cashflow`, cf.id),
          data: {
            ownerId: uid,
            date: clip(cf.date, 32),
            branchId: targetBranchId,
            type: cf.type,
            category: clip(cf.category, 80, 'Umum'),
            description: clip(cf.description, 300, 'Catatan'),
            account: cf.account,
            toAccount: cf.toAccount ?? '',
            amount: nonNeg(cf.amount),
            referenceId: clip(cf.referenceId, 128),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      bundle.debts.forEach((d) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/debts`, d.id),
          data: {
            ownerId: uid,
            creditor: clip(d.creditor, 120),
            description: clip(d.description, 300),
            amount: nonNeg(d.amount),
            dueDate: clip(d.dueDate, 32),
            status: d.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      bundle.wasteLogs.forEach((w) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/wasteLogs`, w.id),
          data: {
            ownerId: uid,
            date: clip(w.date, 32),
            branchId: targetBranchId,
            productId: w.productId,
            productName: clip(w.productName, 140),
            qty: Math.max(0.001, nonNeg(w.qty)),
            unit: clip(w.unit, 32, 'pcs'),
            lossValue: nonNeg(w.lossValue),
            reason: w.reason,
            note: clip(w.note, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      bundle.shifts.forEach((sh) => {
        pendingOps.push(() => ({
          ref: doc(db, `users/${uid}/shifts`, sh.id),
          data: {
            ownerId: uid,
            branchId: targetBranchId,
            cashier: clip(sh.cashier, 100, 'Kasir'),
            shiftName: sh.shiftName,
            openedAt: clip(sh.openedAt, 64),
            closedAt: clip(sh.closedAt, 64),
            openingCash: nonNeg(sh.openingCash),
            expectedCash: nonNeg(sh.expectedCash),
            actualCash: sh.actualCash === undefined ? null : nonNeg(sh.actualCash),
            nonCashSales: nonNeg(sh.nonCashSales),
            cashSales: nonNeg(sh.cashSales),
            transactionCount: nonNeg(sh.transactionCount),
            status: sh.status,
            notes: clip(sh.notes, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      for (let i = 0; i < pendingOps.length; i += 350) {
        const chunkBatch = writeBatch(db);
        pendingOps.slice(i, i + 350).forEach((build) => {
          const { ref, data } = build();
          chunkBatch.set(ref, data);
        });
        await chunkBatch.commit();
      }

      return {
        products: bundle.products.length,
        sales: bundle.sales.length,
        cashflow: bundle.cashflow.length,
      };
    } catch (error) {
      reportError(error, OperationType.WRITE, `users/${uid}`);
      return null;
    } finally {
      setCloudBusy(false);
    }
  };

  const activeBranch =
    state.branches.find((b) => b.id === state.activeBranchId) ||
    state.branches[0] ||
    FALLBACK_BRANCH;

  const setActiveBranch = (branchId: string) => {
    setState((prev) => ({ ...prev, activeBranchId: branchId }));
    if (!user || accountMode !== 'owner') return;
    const path = `users/${user.uid}`;
    void updateDoc(doc(db, 'users', user.uid), {
      activeBranchId: clip(branchId, 128),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const addBranch = (
    branch: Omit<Branch, 'id' | 'dailyFixedCost' | 'dailyRevenueTarget'>
  ) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const id = makeId('br');
    const path = `users/${uid}/branches/${id}`;
    const batch = writeBatch(db);
    batch.set(doc(db, `users/${uid}/branches`, id), {
      ownerId: uid,
      name: clip(branch.name, 120, 'Outlet Baru'),
      address: clip(branch.address, 240),
      initialCapital: nonNeg(branch.initialCapital),
      dailyFixedCost: 350000,
      dailyRevenueTarget: 1200000,
      bankAccount: clip(branch.bankAccount, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      activeBranchId: id,
      updatedAt: serverTimestamp(),
    });
    void batch.commit().catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const updateBranchCapital = (branchId: string, initialCapital: number) => {
    if (!user || accountMode !== 'owner') return;
    const path = `users/${user.uid}/branches/${branchId}`;
    void updateDoc(doc(db, `users/${user.uid}/branches`, branchId), {
      initialCapital: nonNeg(initialCapital),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const updateBranchTargets = (
    branchId: string,
    dailyFixedCost: number,
    dailyRevenueTarget: number
  ) => {
    if (!user || accountMode !== 'owner') return;
    const path = `users/${user.uid}/branches/${branchId}`;
    void updateDoc(doc(db, `users/${user.uid}/branches`, branchId), {
      dailyFixedCost: nonNeg(dailyFixedCost),
      dailyRevenueTarget: nonNeg(dailyRevenueTarget),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const getCustomerTier = (totalSpent: number): { tier: LoyaltyTier; discountPercent: number } => {
    const sorted = [...state.loyalty.tiers].sort((a, b) => b.minSpent - a.minSpent);
    const matched = sorted.find((t) => totalSpent >= t.minSpent) || sorted[sorted.length - 1];
    return {
      tier: matched.tier,
      discountPercent: state.loyalty.enabled ? matched.discountPercent : 0,
    };
  };

  const recordSale = (saleInput: Omit<SaleTransaction, 'id' | 'invoiceNo'>): SaleTransaction => {
    const current = stateRef.current;
    const now = new Date();
    const dateCode = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(now.getDate()).padStart(2, '0')}`;
    const seq = String(current.sales.length + 1).padStart(3, '0');
    const saleId = makeId('tx');
    const resolvedCashier =
      accountMode === 'staff' && activeStaffProfile
        ? activeStaffProfile.staffName
        : saleInput.cashier || user?.displayName || 'Kasir';

    const newSale: SaleTransaction = {
      ...saleInput,
      cashier: resolvedCashier,
      id: saleId,
      invoiceNo: `INV-${dateCode}-${seq}`,
    };

    if (!user || !ownerId) return newSale;
    const batch = writeBatch(db);

    batch.set(doc(db, `users/${ownerId}/sales`, saleId), {
      ownerId,
      invoiceNo: clip(newSale.invoiceNo, 64),
      date: clip(newSale.date, 64),
      branchId: newSale.branchId,
      cashier: clip(newSale.cashier, 100, 'Kasir'),
      shift: newSale.shift,
      channel: newSale.channel,
      tableLabel: clip(newSale.tableLabel, 64),
      paymentMethod: newSale.paymentMethod,
      customerId: clip(newSale.customerId, 128),
      customerName: clip(newSale.customerName, 120, 'Tamu'),
      items: newSale.items.slice(0, 50),
      subtotal: nonNeg(newSale.subtotal),
      discount: nonNeg(newSale.discount),
      channelFee: nonNeg(newSale.channelFee),
      total: nonNeg(newSale.total),
      totalHpp: nonNeg(newSale.totalHpp),
      paidAmount: nonNeg(newSale.paidAmount),
      status: newSale.status,
      note: clip(newSale.note, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const deductionMap: Record<string, number> = {};
    newSale.items.forEach((soldItem) => {
      const menuProd = current.products.find((p) => p.id === soldItem.productId);
      if (!menuProd) return;
      if (menuProd.recipe && menuProd.recipe.length > 0) {
        menuProd.recipe.forEach((ing) => {
          deductionMap[ing.productId] =
            (deductionMap[ing.productId] || 0) + ing.qty * soldItem.qty;
        });
      } else if (menuProd.stock !== null) {
        deductionMap[menuProd.id] = (deductionMap[menuProd.id] || 0) + soldItem.qty;
      }
    });

    current.products.forEach((prod) => {
      const toDeduct = deductionMap[prod.id];
      if (!toDeduct || prod.stock === null) return;
      const remaining = Math.max(0, Number((prod.stock - toDeduct).toFixed(3)));
      batch.update(doc(db, `users/${ownerId}/products`, prod.id), {
        stock: remaining,
        updatedAt: serverTimestamp(),
      });
    });

    const kotId = makeId('kot');
    batch.set(doc(db, `users/${ownerId}/kitchenTickets`, kotId), {
      ownerId,
      invoiceNo: clip(newSale.invoiceNo, 64),
      branchId: newSale.branchId,
      createdAtIso: clip(newSale.date, 64),
      channel: newSale.channel,
      tableLabel: clip(
        newSale.tableLabel || (newSale.channel === 'Offline' ? 'Takeaway' : newSale.channel),
        64,
        'Takeaway'
      ),
      customerName: clip(newSale.customerName, 120, 'Tamu'),
      items: newSale.items.slice(0, 50).map((i) => ({
        name: clip(i.productName, 140),
        qty: i.qty,
        note: clip(i.note, 150),
      })),
      status: 'baru',
      priority: newSale.channel === 'GrabFood' || newSale.channel === 'GoFood' ? 'rush' : 'normal',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (newSale.tableLabel) {
      const targetTable = current.tables.find((t) => t.number === newSale.tableLabel);
      if (targetTable) {
        const timeLabel = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        batch.update(doc(db, `users/${ownerId}/tables`, targetTable.id), {
          status: 'terisi',
          guestName: clip(newSale.customerName, 120, 'Tamu Dine-in'),
          activeInvoice: clip(newSale.invoiceNo, 64),
          occupiedSince: clip(timeLabel, 32),
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Only Owner updates private customer CRM doc (PII isolated)
    if (accountMode === 'owner' && newSale.customerId) {
      const targetCust = current.customers.find((c) => c.id === newSale.customerId);
      if (targetCust) {
        batch.update(doc(db, `users/${ownerId}/customers`, targetCust.id), {
          totalSpent: nonNeg(targetCust.totalSpent + newSale.total),
          orderCount: nonNeg(targetCust.orderCount + 1),
          lastOrderDate: clip(newSale.date, 64),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (newSale.paidAmount > 0) {
      const account: AccountSource =
        newSale.paymentMethod === 'Tunai'
          ? 'Tunai'
          : newSale.paymentMethod === 'QRIS'
          ? 'Gateway'
          : 'Bank';
      const cfId = makeId('cf');
      batch.set(doc(db, `users/${ownerId}/cashflow`, cfId), {
        ownerId,
        date: clip(newSale.date.slice(0, 10), 32),
        branchId: newSale.branchId,
        type: 'income',
        category: newSale.channel === 'Event' ? 'Penjualan Event' : 'Penjualan POS',
        description: clip(
          `${newSale.invoiceNo} — ${newSale.customerName} (${newSale.paymentMethod} · ${newSale.cashier})`,
          300
        ),
        account,
        toAccount: '',
        amount: nonNeg(newSale.paidAmount),
        referenceId: saleId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    current.shifts.forEach((sh) => {
      if (sh.status !== 'Aktif' || sh.branchId !== newSale.branchId) return;
      const isCash = newSale.paymentMethod === 'Tunai';
      const addedCash = isCash ? newSale.paidAmount : 0;
      const addedNonCash = isCash ? 0 : newSale.paidAmount;
      batch.update(doc(db, `users/${ownerId}/shifts`, sh.id), {
        cashSales: nonNeg(sh.cashSales + addedCash),
        nonCashSales: nonNeg(sh.nonCashSales + addedNonCash),
        expectedCash: nonNeg(sh.expectedCash + addedCash),
        transactionCount: nonNeg(sh.transactionCount + 1),
        updatedAt: serverTimestamp(),
      });
    });

    void batch
      .commit()
      .catch((error) => reportError(error, OperationType.WRITE, `users/${ownerId}/sales/${saleId}`));

    return newSale;
  };

  const executeBatchProduction = (
    productId: string,
    batchCount: number,
    customYieldTotal?: number
  ) => {
    if (!user || !ownerId || batchCount <= 0) return;
    const current = stateRef.current;
    const target = current.products.find((p) => p.id === productId);
    if (!target) return;

    const deductionMap: Record<string, number> = {};
    if (target.recipe && target.recipe.length > 0) {
      target.recipe.forEach((ing) => {
        deductionMap[ing.productId] = (deductionMap[ing.productId] || 0) + ing.qty * batchCount;
      });
    }

    const yieldPerBatch = target.batchYield && target.batchYield > 0 ? target.batchYield : 1;
    const producedQty =
      customYieldTotal !== undefined && customYieldTotal > 0
        ? customYieldTotal
        : Number((batchCount * yieldPerBatch).toFixed(3));

    const computedHpp =
      target.recipe && target.recipe.length > 0
        ? computeRecipeHpp(target.recipe, producedQty / batchCount, current.products)
        : target.hpp;

    const batch = writeBatch(db);
    batch.update(doc(db, `users/${ownerId}/products`, target.id), {
      stock: nonNeg(Number(((target.stock ?? 0) + producedQty).toFixed(3))),
      hpp: nonNeg(computedHpp > 0 ? computedHpp : target.hpp),
      updatedAt: serverTimestamp(),
    });

    current.products.forEach((p) => {
      if (p.id === target.id) return;
      const deduct = deductionMap[p.id];
      if (deduct && p.stock !== null) {
        batch.update(doc(db, `users/${ownerId}/products`, p.id), {
          stock: Math.max(0, Number((p.stock - deduct).toFixed(3))),
          updatedAt: serverTimestamp(),
        });
      }
    });

    void batch
      .commit()
      .catch((error) =>
        reportError(error, OperationType.UPDATE, `users/${ownerId}/products/${productId}`)
      );
  };

  const updateProductRecipe = (
    productId: string,
    recipe: RecipeIngredient[],
    batchYield?: number
  ) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const current = stateRef.current;
    const target = current.products.find((p) => p.id === productId);
    if (!target) return;

    const boundedRecipe = recipe.slice(0, 30);
    const nextBatchYield = nonNeg(batchYield ?? target.batchYield ?? 1);
    const autoHpp = computeRecipeHpp(boundedRecipe, nextBatchYield, current.products);
    const path = `users/${uid}/products/${productId}`;

    void updateDoc(doc(db, `users/${uid}/products`, productId), {
      recipe: boundedRecipe,
      batchYield: nextBatchYield,
      hpp: nonNeg(boundedRecipe.length > 0 && autoHpp > 0 ? autoHpp : target.hpp),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const advanceKitchenTicket = (ticketId: string, nextStatus: KitchenStatus) => {
    if (!user || !ownerId) return;
    const path = `users/${ownerId}/kitchenTickets/${ticketId}`;
    void updateDoc(doc(db, `users/${ownerId}/kitchenTickets`, ticketId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const toggleKitchenPriority = (ticketId: string) => {
    if (!user || !ownerId) return;
    const target = stateRef.current.kitchenTickets.find((t) => t.id === ticketId);
    if (!target || target.status === 'selesai') return;
    const path = `users/${ownerId}/kitchenTickets/${ticketId}`;
    void updateDoc(doc(db, `users/${ownerId}/kitchenTickets`, ticketId), {
      priority: target.priority === 'rush' ? 'normal' : 'rush',
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const updateTableStatus = (tableId: string, status: TableStatus, guestName?: string) => {
    if (!user || !ownerId) return;
    const target = stateRef.current.tables.find((t) => t.id === tableId);
    if (!target) return;
    const timeLabel = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const path = `users/${ownerId}/tables/${tableId}`;
    const payload =
      status === 'kosong'
        ? {
            status: 'kosong',
            guestName: '',
            activeInvoice: '',
            occupiedSince: '',
            updatedAt: serverTimestamp(),
          }
        : {
            status,
            guestName: clip(guestName ?? target.guestName ?? 'Tamu Dine-in', 120),
            activeInvoice: clip(target.activeInvoice, 64),
            occupiedSince: clip(target.occupiedSince ?? timeLabel, 32),
            updatedAt: serverTimestamp(),
          };
    void updateDoc(doc(db, `users/${ownerId}/tables`, tableId), payload).catch((error) =>
      reportError(error, OperationType.UPDATE, path)
    );
  };

  const recordWaste = (input: {
    productId: string;
    qty: number;
    reason: WasteLog['reason'];
    note?: string;
  }) => {
    if (!user || !ownerId || input.qty <= 0) return;
    const current = stateRef.current;
    const target = current.products.find((p) => p.id === input.productId);
    if (!target) return;

    const lossValue = Math.round(target.hpp * input.qty);
    const wasteId = makeId('w');
    const actorTag =
      accountMode === 'staff' && activeStaffProfile ? `[${activeStaffProfile.staffName}] ` : '';
    const batch = writeBatch(db);
    batch.set(doc(db, `users/${ownerId}/wasteLogs`, wasteId), {
      ownerId,
      date: new Date().toISOString().slice(0, 10),
      branchId: activeBranch.id,
      productId: target.id,
      productName: clip(target.name, 140),
      qty: Math.max(0.001, nonNeg(input.qty)),
      unit: clip(target.unit, 32, 'pcs'),
      lossValue: nonNeg(lossValue),
      reason: input.reason,
      note: clip(`${actorTag}${input.note || ''}`, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (target.stock !== null) {
      batch.update(doc(db, `users/${ownerId}/products`, target.id), {
        stock: Math.max(0, Number((target.stock - input.qty).toFixed(3))),
        updatedAt: serverTimestamp(),
      });
    }
    void batch
      .commit()
      .catch((error) =>
        reportError(error, OperationType.CREATE, `users/${ownerId}/wasteLogs/${wasteId}`)
      );
  };

  const markSalePaid = (saleId: string, account: AccountSource) => {
    if (!user || !ownerId) return;
    const target = stateRef.current.sales.find((s) => s.id === saleId);
    if (!target || target.status === 'Lunas') return;
    const remaining = Math.max(0, target.total - target.paidAmount);
    const batch = writeBatch(db);
    batch.update(doc(db, `users/${ownerId}/sales`, saleId), {
      status: 'Lunas',
      paidAmount: nonNeg(target.total),
      updatedAt: serverTimestamp(),
    });
    if (remaining > 0) {
      const cfId = makeId('cf');
      batch.set(doc(db, `users/${ownerId}/cashflow`, cfId), {
        ownerId,
        date: new Date().toISOString().slice(0, 10),
        branchId: target.branchId,
        type: 'income',
        category: 'Pelunasan Piutang',
        description: clip(`Pelunasan ${target.invoiceNo} — ${target.customerName}`, 300),
        account,
        toAccount: '',
        amount: nonNeg(remaining),
        referenceId: target.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    void batch
      .commit()
      .catch((error) =>
        reportError(error, OperationType.UPDATE, `users/${ownerId}/sales/${saleId}`)
      );
  };

  const deleteSale = (saleId: string) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const batch = writeBatch(db);
    batch.delete(doc(db, `users/${uid}/sales`, saleId));
    stateRef.current.cashflow
      .filter((c) => c.referenceId === saleId)
      .forEach((c) => batch.delete(doc(db, `users/${uid}/cashflow`, c.id)));
    void batch
      .commit()
      .catch((error) => reportError(error, OperationType.DELETE, `users/${uid}/sales/${saleId}`));
  };

  const upsertProduct = (input: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const current = stateRef.current;
    const boundedRecipe = (input.recipe ?? []).slice(0, 30);
    const batchYield = nonNeg(input.batchYield ?? 1);
    const autoHpp =
      boundedRecipe.length > 0
        ? computeRecipeHpp(boundedRecipe, batchYield, current.products)
        : input.hpp;
    const finalHpp = nonNeg(autoHpp > 0 ? autoHpp : input.hpp);

    if (input.id) {
      const path = `users/${uid}/products/${input.id}`;
      void updateDoc(doc(db, `users/${uid}/products`, input.id), {
        sku: clip(input.sku, 64, 'SKU'),
        name: clip(input.name, 140, 'Produk'),
        category: clip(input.category, 80, 'Umum'),
        type: input.type,
        unit: clip(input.unit, 32, 'pcs'),
        stock: input.stock === null ? null : nonNeg(input.stock),
        minThreshold: nonNeg(input.minThreshold),
        hpp: finalHpp,
        price: nonNeg(input.price),
        batchYield,
        recipe: boundedRecipe,
        branchId: input.branchId || activeBranch.id,
        updatedAt: serverTimestamp(),
      }).catch((error) => reportError(error, OperationType.UPDATE, path));
    } else {
      const id = makeId('p');
      const path = `users/${uid}/products/${id}`;
      void setDoc(doc(db, `users/${uid}/products`, id), {
        ownerId: uid,
        sku: clip(input.sku, 64, `SKU-${Date.now().toString().slice(-4)}`),
        name: clip(input.name, 140, 'Produk Baru'),
        category: clip(input.category, 80, 'Umum'),
        type: input.type,
        unit: clip(input.unit, 32, 'pcs'),
        stock: input.stock === null ? null : nonNeg(input.stock),
        minThreshold: nonNeg(input.minThreshold),
        hpp: finalHpp,
        price: nonNeg(input.price),
        batchYield,
        recipe: boundedRecipe,
        branchId: input.branchId || activeBranch.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((error) => reportError(error, OperationType.CREATE, path));
    }
  };

  const deleteProduct = (productId: string) => {
    if (!user || accountMode !== 'owner') return;
    const path = `users/${user.uid}/products/${productId}`;
    void deleteDoc(doc(db, `users/${user.uid}/products`, productId)).catch((error) =>
      reportError(error, OperationType.DELETE, path)
    );
  };

  const adjustStock = (
    productId: string,
    delta: number,
    recordExpense?: { unitCost: number; account: AccountSource; note: string }
  ) => {
    if (!user || !ownerId) return;
    const target = stateRef.current.products.find((p) => p.id === productId);
    if (!target) return;

    const nextStock =
      target.stock === null
        ? Math.max(0, delta)
        : Math.max(0, Number((target.stock + delta).toFixed(3)));

    const batch = writeBatch(db);
    batch.update(doc(db, `users/${ownerId}/products`, productId), {
      stock: nextStock,
      updatedAt: serverTimestamp(),
    });

    if (accountMode === 'owner' && recordExpense && delta > 0 && recordExpense.unitCost > 0) {
      const cfId = makeId('cf');
      batch.set(doc(db, `users/${ownerId}/cashflow`, cfId), {
        ownerId,
        date: new Date().toISOString().slice(0, 10),
        branchId: activeBranch.id,
        type: 'expense',
        category: target.type === 'raw' ? 'Bahan Baku' : 'Pembelian Stok',
        description: clip(
          `Restok ${delta} ${target.unit} ${target.name}${
            recordExpense.note ? ` (${recordExpense.note})` : ''
          }`,
          300
        ),
        account: recordExpense.account,
        toAccount: '',
        amount: nonNeg(Math.round(delta * recordExpense.unitCost)),
        referenceId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    void batch
      .commit()
      .catch((error) =>
        reportError(error, OperationType.UPDATE, `users/${ownerId}/products/${productId}`)
      );
  };

  const addCustomer = (
    customer: Omit<Customer, 'id' | 'totalSpent' | 'unsyncedSpent' | 'orderCount' | 'lastOrderDate'>
  ) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const id = makeId('c');
    const path = `users/${uid}/customers/${id}`;
    void setDoc(doc(db, `users/${uid}/customers`, id), {
      ownerId: uid,
      name: clip(customer.name, 120, 'Pelanggan'),
      phone: clip(customer.phone, 40),
      email: clip(customer.email, 160),
      totalSpent: 0,
      unsyncedSpent: 0,
      orderCount: 0,
      lastOrderDate: new Date().toISOString(),
      notes: clip(customer.notes, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const syncAllCustomerLoyalty = () => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const toSync = stateRef.current.customers.filter((c) => c.unsyncedSpent > 0);
    if (toSync.length === 0) return;
    const batch = writeBatch(db);
    toSync.forEach((c) => {
      batch.update(doc(db, `users/${uid}/customers`, c.id), {
        totalSpent: nonNeg(c.totalSpent + c.unsyncedSpent),
        unsyncedSpent: 0,
        updatedAt: serverTimestamp(),
      });
    });
    void batch
      .commit()
      .catch((error) => reportError(error, OperationType.UPDATE, `users/${uid}/customers`));
  };

  const addSupplier = (
    supplier: Omit<Supplier, 'id' | 'totalPurchased' | 'outstandingDebt' | 'lastSupplyDate'>
  ) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const id = makeId('sup');
    const path = `users/${uid}/suppliers/${id}`;
    void setDoc(doc(db, `users/${uid}/suppliers`, id), {
      ownerId: uid,
      name: clip(supplier.name, 120, 'Supplier'),
      contactPerson: clip(supplier.contactPerson, 120),
      phone: clip(supplier.phone, 40),
      category: clip(supplier.category, 80),
      totalPurchased: 0,
      outstandingDebt: 0,
      lastSupplyDate: new Date().toISOString().slice(0, 10),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const updateLoyaltyConfig = (config: LoyaltyConfig) => {
    if (!user || accountMode !== 'owner') return;
    const path = `users/${user.uid}`;
    void updateDoc(doc(db, 'users', user.uid), {
      loyalty: {
        enabled: Boolean(config.enabled),
        tiers: config.tiers.slice(0, 10),
      },
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const addCashflow = (entry: Omit<CashflowEntry, 'id'>) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const id = makeId('cf');
    const path = `users/${uid}/cashflow/${id}`;
    void setDoc(doc(db, `users/${uid}/cashflow`, id), {
      ownerId: uid,
      date: clip(entry.date, 32, new Date().toISOString().slice(0, 10)),
      branchId: entry.branchId || activeBranch.id,
      type: entry.type,
      category: clip(entry.category, 80, 'Umum'),
      description: clip(entry.description, 300, 'Catatan kas'),
      account: entry.account,
      toAccount: entry.toAccount ?? '',
      amount: nonNeg(entry.amount),
      referenceId: clip(entry.referenceId, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const deleteCashflow = (id: string) => {
    if (!user || accountMode !== 'owner') return;
    const path = `users/${user.uid}/cashflow/${id}`;
    void deleteDoc(doc(db, `users/${user.uid}/cashflow`, id)).catch((error) =>
      reportError(error, OperationType.DELETE, path)
    );
  };

  const transferBetweenAccounts = (
    from: AccountSource,
    to: AccountSource,
    amount: number,
    note: string
  ) => {
    if (!user || accountMode !== 'owner' || from === to || amount <= 0) return;
    const uid = user.uid;
    const id = makeId('cf');
    const path = `users/${uid}/cashflow/${id}`;
    void setDoc(doc(db, `users/${uid}/cashflow`, id), {
      ownerId: uid,
      date: new Date().toISOString().slice(0, 10),
      branchId: activeBranch.id,
      type: 'transfer',
      category: 'Transfer Antar Akun',
      description: clip(note || `Transfer dari ${from} ke ${to}`, 300),
      account: from,
      toAccount: to,
      amount: nonNeg(amount),
      referenceId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const addDebt = (debt: Omit<DebtItem, 'id'>) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const id = makeId('d');
    const path = `users/${uid}/debts/${id}`;
    void setDoc(doc(db, `users/${uid}/debts`, id), {
      ownerId: uid,
      creditor: clip(debt.creditor, 120, 'Kreditur'),
      description: clip(debt.description, 300, 'Hutang usaha'),
      amount: nonNeg(debt.amount),
      dueDate: clip(debt.dueDate, 32, new Date().toISOString().slice(0, 10)),
      status: debt.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const payDebt = (debtId: string, account: AccountSource) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const target = stateRef.current.debts.find((d) => d.id === debtId);
    if (!target || target.status === 'Lunas') return;

    const batch = writeBatch(db);
    batch.update(doc(db, `users/${uid}/debts`, debtId), {
      status: 'Lunas',
      updatedAt: serverTimestamp(),
    });
    const cfId = makeId('cf');
    batch.set(doc(db, `users/${uid}/cashflow`, cfId), {
      ownerId: uid,
      date: new Date().toISOString().slice(0, 10),
      branchId: activeBranch.id,
      type: 'expense',
      category: 'Pembayaran Hutang',
      description: clip(`Pelunasan hutang ke ${target.creditor} — ${target.description}`, 300),
      account,
      toAccount: '',
      amount: nonNeg(target.amount),
      referenceId: debtId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void batch
      .commit()
      .catch((error) => reportError(error, OperationType.UPDATE, `users/${uid}/debts/${debtId}`));
  };

  const addAsset = (asset: Omit<FixedAsset, 'id'>) => {
    if (!user || accountMode !== 'owner') return;
    const uid = user.uid;
    const id = makeId('a');
    const path = `users/${uid}/assets/${id}`;
    void setDoc(doc(db, `users/${uid}/assets`, id), {
      ownerId: uid,
      name: clip(asset.name, 120, 'Aset'),
      category: clip(asset.category, 80, 'Peralatan'),
      purchaseDate: clip(asset.purchaseDate, 32, new Date().toISOString().slice(0, 10)),
      value: nonNeg(asset.value),
      depreciationPerMonth: nonNeg(asset.depreciationPerMonth),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const openShift = (cashier: string, shiftName: 'Pagi' | 'Siang' | 'Malam', openingCash: number) => {
    if (!user || !ownerId) return;
    const id = makeId('sh');
    const path = `users/${ownerId}/shifts/${id}`;
    const resolvedName =
      accountMode === 'staff' && activeStaffProfile
        ? activeStaffProfile.staffName
        : cashier || user.displayName || 'Kasir';
    void setDoc(doc(db, `users/${ownerId}/shifts`, id), {
      ownerId,
      branchId: activeBranch.id,
      cashier: clip(resolvedName, 100, 'Kasir'),
      shiftName,
      openedAt: new Date().toISOString(),
      closedAt: '',
      openingCash: nonNeg(openingCash),
      expectedCash: nonNeg(openingCash),
      actualCash: null,
      nonCashSales: 0,
      cashSales: 0,
      transactionCount: 0,
      status: 'Aktif',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.CREATE, path));
  };

  const closeShift = (shiftId: string, actualCash: number, notes: string) => {
    if (!user || !ownerId) return;
    const path = `users/${ownerId}/shifts/${shiftId}`;
    void updateDoc(doc(db, `users/${ownerId}/shifts`, shiftId), {
      status: 'Selesai',
      closedAt: new Date().toISOString(),
      actualCash: nonNeg(actualCash),
      notes: clip(notes, 300),
      updatedAt: serverTimestamp(),
    }).catch((error) => reportError(error, OperationType.UPDATE, path));
  };

  const resetDemoData = () => {
    void loadDemoData();
  };

  const signIn = async () => {
    await signInWithGoogle();
  };

  const signOut = async () => {
    await signOutUser();
  };

  return (
    <BusinessContext.Provider
      value={{
        user,
        authReady,
        cloudLoading,
        cloudBusy,
        onboardingCompleted,
        accountMode,
        workspaceOwnerId,
        activeStaffProfile,
        availableStaffInvites,
        ownerStaffList,
        staffPreviewMode,
        staffPreviewRole,
        setStaffPreview,
        enterStaffWorkspace,
        exitToOwnerWorkspace,
        inviteStaff,
        updateStaffInvite,
        deleteStaffInvite,
        signIn,
        signOut,
        initializeEmptyBusiness,
        loadDemoData,
        importMentaiGooReports,
        importJsonReportBundle,
        state,
        activeBranch,
        setActiveBranch,
        addBranch,
        updateBranchCapital,
        updateBranchTargets,
        recordSale,
        markSalePaid,
        deleteSale,
        advanceKitchenTicket,
        toggleKitchenPriority,
        updateTableStatus,
        recordWaste,
        upsertProduct,
        updateProductRecipe,
        deleteProduct,
        adjustStock,
        executeBatchProduction,
        addCustomer,
        syncAllCustomerLoyalty,
        addSupplier,
        updateLoyaltyConfig,
        getCustomerTier,
        addCashflow,
        deleteCashflow,
        transferBetweenAccounts,
        addDebt,
        payDebt,
        addAsset,
        openShift,
        closeShift,
        resetDemoData,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const ctx = useContext(BusinessContext);
  if (!ctx) throw new Error('useBusiness must be used inside BusinessProvider');
  return ctx;
}
