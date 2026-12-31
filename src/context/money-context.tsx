import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { useAuth } from '@/context/auth-context';
import {
  dbRepository,
  getCurrentDatabaseScope,
  initDatabase,
  OutboxEntry,
  setDatabaseScope,
  SyncEntity,
} from '@/db/database';
import { CloudSnapshotMeta, firestoreService } from '@/services/firestore-service';
import { flushOutbox } from '@/services/sync';
import {
  BudgetPlan,
  BudgetProgress,
  Category,
  Debt,
  MonthlyOverview,
  SavingGoal,
  Transaction,
  Wallet,
} from '@/types/money';
import { getCurrentMonthRange } from '@/utils/format';
import {
  computeBudgetMetrics,
  getCategoryBudgetStatus,
  getCategorySortRank,
  getDurationDays,
  sanitizeAllocations,
  sortBudgetPlans,
  sumAllocations,
  validateBudgetPlanInput,
} from '@/utils/budget';

export interface MoneyContextType {
  loading: boolean;
  error: string | null;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  currentMonthTransactions: Transaction[];
  budgetPlans: BudgetPlan[];
  activeBudgetPlan: BudgetPlan | null;
  savingGoals: SavingGoal[];
  debts: Debt[];
  overview: MonthlyOverview;
  budgetProgress: BudgetProgress[];
  refresh: () => Promise<void>;
  addTransaction: (tx: Omit<Transaction, 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  updateCategoryBudget: (categoryId: string, monthlyBudget: number) => Promise<void>;
  updateCategory: (categoryId: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  addCategory: (cat: Omit<Category, 'id' | 'updatedAt'>) => Promise<Category>;
  updateWallet: (walletId: string, updates: Partial<Wallet>) => Promise<void>;
  addWallet: (wallet: Omit<Wallet, 'id' | 'updatedAt'>) => Promise<Wallet>;
  deleteWallet: (walletId: string) => Promise<void>;
  resetAllWalletBalances: () => Promise<void>;
  addBudgetPlan: (plan: BudgetPlan) => Promise<void>;
  updateBudgetPlan: (id: string, updates: Partial<BudgetPlan>) => Promise<void>;
  deleteBudgetPlan: (id: string) => Promise<void>;
  setActiveBudgetPlanId: (id: string) => Promise<void>;
  addSavingGoal: (goal: Omit<SavingGoal, 'id' | 'updatedAt'>) => Promise<void>;
  updateSavingGoalProgress: (id: string, addedAmount: number) => Promise<void>;
  deleteSavingGoal: (id: string) => Promise<void>;
  addDebt: (debt: Omit<Debt, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  settleDebt: (id: string) => Promise<void>;
  deleteDebt: (id: string) => Promise<void>;
}

const MoneyContext = createContext<MoneyContextType | null>(null);

export function MoneyProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const scope = user ? `user_${user.uid}` : 'guest';
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgetPlans, setBudgetPlans] = useState<BudgetPlan[]>([]);
  const [savingGoals, setSavingGoals] = useState<SavingGoal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error] = useState<string | null>(null);

  const reloadSeq = useRef(0);

  const refreshEntityLocal = useCallback(async (entity: SyncEntity) => {
    switch (entity) {
      case 'wallets':
        setWallets(await dbRepository.getWallets());
        break;
      case 'categories':
        setCategories(await dbRepository.getCategories());
        break;
      case 'transactions':
        setTransactions(await dbRepository.getTransactions(5000));
        break;
      case 'budget_plans':
        setBudgetPlans(await dbRepository.getBudgetPlans());
        break;
      case 'saving_goals':
        setSavingGoals(await dbRepository.getSavingGoals());
        break;
      case 'debts':
        setDebts(await dbRepository.getDebts());
        break;
    }
  }, []);

  const readLocalAll = useCallback(async () => {
    const [w, c, t, bp, sg, d] = await Promise.all([
      dbRepository.getWallets(),
      dbRepository.getCategories(),
      dbRepository.getTransactions(5000),
      dbRepository.getBudgetPlans(),
      dbRepository.getSavingGoals(),
      dbRepository.getDebts(),
    ]);
    return { w, c, t, bp, sg, d };
  }, []);

  const applyLocalAll = useCallback(
    (data: Awaited<ReturnType<typeof readLocalAll>>) => {
      setWallets(data.w);
      setCategories(data.c);
      setTransactions(data.t);
      setBudgetPlans(data.bp);
      setSavingGoals(data.sg);
      setDebts(data.d);
    },
    []
  );

  const reloadData = useCallback(
    async (resetState = false) => {
      const seq = ++reloadSeq.current;
      const loadScope = scope;
      if (resetState) {
        // Bersihkan state lama sebelum memuat data pemilik sesi saat ini.
        setWallets([]);
        setCategories([]);
        setTransactions([]);
        setBudgetPlans([]);
        setSavingGoals([]);
        setDebts([]);
        setLoading(true);
      }
      try {
        // Database lokal dipisahkan per pengguna agar data akun lain tidak terbaca.
        setDatabaseScope(loadScope);
        await initDatabase();
        if (getCurrentDatabaseScope() !== loadScope || seq !== reloadSeq.current) return;
        const data = await readLocalAll();
        if (getCurrentDatabaseScope() !== loadScope || seq !== reloadSeq.current) return;
        applyLocalAll(data);
      } catch (err) {
        // Jangan pernah menghapus cache lokal hanya karena pembacaan gagal.
        console.warn('[db] Gagal memuat data lokal:', err);
      } finally {
        if (seq === reloadSeq.current) setLoading(false);
      }
    },
    [scope, readLocalAll, applyLocalAll]
  );

  // Sinkronisasi data awal & Firestore listener jika user login
  useEffect(() => {
    let active = true;
    const loadScope = scope;
    setDatabaseScope(loadScope);
    const unsubs: (() => void)[] = [];
    let chain: Promise<void> = Promise.resolve();
    let flushing = false;
    let flushAgain = false;

    const isCurrent = () => active && getCurrentDatabaseScope() === loadScope;

    const triggerFlush = (uid: string) => {
      if (!isCurrent()) return;
      if (flushing) {
        flushAgain = true;
        return;
      }
      flushing = true;
      flushOutbox(uid, loadScope)
        .catch(() => undefined)
        .finally(() => {
          flushing = false;
          if (flushAgain && isCurrent()) {
            flushAgain = false;
            triggerFlush(uid);
          }
        });
    };

    const queueTask = (task: () => Promise<void>) => {
      chain = chain
        .then(task)
        .catch((err) => console.warn('[sync] Gagal menerapkan data cloud:', err));
    };

    const handleCloud = (
      uid: string,
      entity: SyncEntity,
      items: any[],
      meta: CloudSnapshotMeta
    ) => {
      if (!isCurrent()) return;
      // Snapshot kosong dari cache (misalnya saat offline) bukan bukti data cloud kosong.
      // Pertahankan cache SQLite agar data tidak hilang.
      if (meta.fromCache && items.length === 0) return;
      queueTask(async () => {
        if (!isCurrent()) return;
        await dbRepository.applyCloudCollection(entity, items, {
          authoritative: !meta.fromCache,
        });
        if (!isCurrent()) return;
        await refreshEntityLocal(entity);
        if (entity === 'transactions') setLoading(false);
        // Data server baru masuk: lanjutkan antrean lokal yang belum terkirim.
        if (!meta.fromCache) triggerFlush(uid);
      });
    };

    const start = async () => {
      // Muat cache SQLite dulu agar instan muncul, walau sedang offline.
      await reloadData(true);
      if (!isCurrent() || !user) return;

      const uid = user.uid;

      // Lanjutkan perubahan yang tertunda dari sesi sebelumnya.
      triggerFlush(uid);

      unsubs.push(
        firestoreService.subscribeWallets(uid, (w, m) => handleCloud(uid, 'wallets', w, m)),
        firestoreService.subscribeCategories(uid, (c, m) =>
          handleCloud(uid, 'categories', c, m)
        ),
        firestoreService.subscribeTransactions(uid, (t, m) =>
          handleCloud(uid, 'transactions', t, m)
        ),
        firestoreService.subscribeBudgetPlans(uid, (bp, m) =>
          handleCloud(uid, 'budget_plans', bp, m)
        ),
        firestoreService.subscribeSavingGoals(uid, (g, m) =>
          handleCloud(uid, 'saving_goals', g, m)
        ),
        firestoreService.subscribeDebts(uid, (d, m) => handleCloud(uid, 'debts', d, m))
      );

      // Kategori default hanya dibuat sekali untuk akun yang belum punya kategori.
      try {
        const initKey = `@amyoney_user_initialized_${uid}`;
        const initialized = await AsyncStorage.getItem(initKey);
        if (!initialized) {
          await firestoreService.ensureDefaultCategories(uid);
          await AsyncStorage.setItem(initKey, '1');
        }
      } catch {
        // Coba lagi saat koneksi tersedia.
      }
      if (!isCurrent()) return;

      // Bersihkan data contoh lama yang sempat tersimpan di cloud akun ini.
      try {
        await firestoreService.cleanupDummyData(uid);
      } catch {
        // Abaikan bila koneksi belum tersedia; akan dicoba lagi saat login berikutnya.
      }
      if (!isCurrent()) return;

      // Pindahkan tabungan & hutang lokal sekali saja ke cloud milik akun ini.
      try {
        const migrateKey = `@amyoney_local_goals_migrated_${uid}`;
        const migrated = await AsyncStorage.getItem(migrateKey);
        if (!migrated && isCurrent()) {
          const [localGoals, localDebts] = await Promise.all([
            dbRepository.getSavingGoals(),
            dbRepository.getDebts(),
          ]);
          // Jangan dorong data akun lain bila sesi berganti saat pembacaan berjalan.
          if (!isCurrent()) return;
          for (const g of localGoals) {
            await firestoreService.setSavingGoal(uid, g);
          }
          for (const d of localDebts) {
            await firestoreService.setDebt(uid, d);
          }
          await AsyncStorage.setItem(migrateKey, '1');
        }
      } catch {
        // Coba lagi saat koneksi tersedia.
      }
    };

    const timer = setTimeout(() => {
      start();
    }, 0);

    // Saat aplikasi kembali aktif atau jaringan kembali, lanjutkan antrean sinkronisasi.
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && user && isCurrent()) triggerFlush(user.uid);
    });
    let removeOnline: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onOnline = () => {
        if (user && isCurrent()) triggerFlush(user.uid);
      };
      window.addEventListener('online', onOnline);
      removeOnline = () => window.removeEventListener('online', onOnline);
    }

    return () => {
      active = false;
      clearTimeout(timer);
      appStateSub.remove();
      if (removeOnline) removeOnline();
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // Abaikan error saat melepas listener.
        }
      });
    };
  }, [user, scope, reloadData, refreshEntityLocal]);

  /**
   * Catat perubahan lokal ke outbox lalu kirim ke Firebase di latar belakang.
   * Bila offline atau gagal, operasi tetap tersimpan di SQLite dan diulang otomatis.
   */
  const queueCloudOp = useCallback(
    async (
      entity: SyncEntity,
      op: 'upsert' | 'delete',
      recordId: string,
      record: any,
      extra?: any
    ) => {
      const uid = user?.uid;
      if (!uid) return;
      const entry: OutboxEntry = {
        id: `${entity}:${recordId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        entity,
        op,
        recordId,
        payload: JSON.stringify({ record, extra: extra ?? null }),
        createdAt: new Date().toISOString(),
      };
      try {
        await dbRepository.enqueueOutbox(entry);
        flushOutbox(uid, scope).catch(() => undefined);
      } catch (err) {
        console.warn('[sync] Gagal mencatat antrean sinkronisasi:', err);
      }
    },
    [user, scope]
  );

  // Refresh manual: baca cache SQLite, kirim antrean, lalu tarik data terbaru dari Firebase.
  const refresh = useCallback(async () => {
    const loadScope = scope;
    await reloadData();
    const uid = user?.uid;
    if (!uid || getCurrentDatabaseScope() !== loadScope) return;
    try {
      await flushOutbox(uid, loadScope);
    } catch {
      // Abaikan; antrean dicoba lagi nanti.
    }
    if (getCurrentDatabaseScope() !== loadScope) return;
    try {
      const cloud = await firestoreService.fetchAllCollections(uid);
      if (getCurrentDatabaseScope() !== loadScope) return;
      for (const [entity, data] of Object.entries(cloud)) {
        if (data.fromCache && data.items.length === 0) continue;
        await dbRepository.applyCloudCollection(entity as SyncEntity, data.items, {
          authoritative: !data.fromCache,
        });
      }
      if (getCurrentDatabaseScope() !== loadScope) return;
      await reloadData();
    } catch {
      // Offline atau gagal mengambil data: cache SQLite tetap ditampilkan.
    }
  }, [scope, user, reloadData]);

  // Anggaran terpilih untuk dasbor: yang bertanda isActive, atau anggaran aktif terdekat.
  const nonArchivedPlans = sortBudgetPlans(budgetPlans.filter((p) => !p.archived));
  const activeBudgetPlan =
    budgetPlans.find((p) => p.isActive && !p.archived) ||
    nonArchivedPlans[0] ||
    null;

  // Kalkulasi agregasi arus kas bulan ini secara reaktif
  const { start: monthStart, end: monthEnd } = getCurrentMonthRange();
  const currentMonthTransactions = transactions.filter(
    (tx) => tx.date >= monthStart && tx.date <= monthEnd
  );

  const totalBalance = wallets
    .filter((w) => w.isActive !== false)
    .reduce((sum, w) => sum + w.balance, 0);

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  for (const tx of currentMonthTransactions) {
    if (tx.type === 'income') monthlyIncome += tx.amount;
    if (tx.type === 'expense') monthlyExpense += tx.amount;
  }
  const netCashFlow = monthlyIncome - monthlyExpense;

  const expenseCategories = categories.filter((c) => c.type === 'expense');

  // Pagu diturunkan dari anggaran terpilih. Bila belum ada anggaran sama sekali,
  // pertahankan kompatibilitas dengan pagu bulanan lama di kategori.
  let budgetProgress: BudgetProgress[];
  if (activeBudgetPlan) {
    const metrics = computeBudgetMetrics(activeBudgetPlan, transactions, categories);
    budgetProgress = metrics.breakdown.map((item) => {
      const category: Category =
        categories.find((c) => c.id === item.catId) || {
          id: item.catId,
          name: item.name,
          type: 'expense',
          icon: item.icon,
          color: item.color,
          monthlyBudget: 0,
          updatedAt: '',
        };
      return {
        category,
        allocated: item.allocated,
        spent: item.spent,
        remaining: item.remaining,
        percentUsed: item.percentUsed,
        isOverBudget: item.isOver,
        status: item.status,
      };
    });
  } else {
    budgetProgress = expenseCategories
      .filter((c) => c.monthlyBudget > 0)
      .map((cat) => {
        const spent = currentMonthTransactions
          .filter((tx) => tx.categoryId === cat.id && tx.type === 'expense')
          .reduce((sum, tx) => sum + tx.amount, 0);
        const allocated = cat.monthlyBudget;
        const remaining = allocated - spent;
        const percentUsed = allocated > 0 ? (spent / allocated) * 100 : 0;
        return {
          category: cat,
          allocated,
          spent,
          remaining,
          percentUsed,
          isOverBudget: spent > allocated,
          status: getCategoryBudgetStatus(allocated, spent),
        };
      })
      .sort((a, b) => {
        const rankDiff = getCategorySortRank(a.status!) - getCategorySortRank(b.status!);
        if (rankDiff !== 0) return rankDiff;
        return b.percentUsed - a.percentUsed || b.allocated - a.allocated;
      });
  }

  const totalAllocatedBudget = activeBudgetPlan
    ? sumAllocations(activeBudgetPlan.allocations)
    : expenseCategories.reduce((sum, c) => sum + (c.monthlyBudget || 0), 0);
  const totalBudgetSpent = budgetProgress.reduce((sum, b) => sum + b.spent, 0);

  const overview: MonthlyOverview = {
    totalBalance,
    monthlyIncome,
    monthlyExpense,
    netCashFlow,
    totalAllocatedBudget,
    totalBudgetSpent,
  };

  /**
   * 1. Tambah Transaksi Secara Optimistik & Instan
   */
  const addTransaction = useCallback(
    async (tx: Omit<Transaction, 'createdAt' | 'updatedAt'>) => {
      // Tolak nominal tidak valid agar saldo dan laporan tidak rusak.
      if (!Number.isFinite(tx.amount) || tx.amount <= 0) {
        console.warn('addTransaction: nominal tidak valid, diabaikan.');
        return;
      }
      if (tx.type === 'transfer' && (!tx.toWalletId || tx.toWalletId === tx.walletId)) {
        console.warn('addTransaction: dompet tujuan transfer tidak valid, diabaikan.');
        return;
      }
      const now = new Date().toISOString();
      const newTx: Transaction = { ...tx, createdAt: now, updatedAt: now };

      // OPTIMISTIC STATE UPDATE: Langsung update state React agar detik itu juga muncul di UI!
      setTransactions((prev) => [newTx, ...prev]);

      setWallets((prev) =>
        prev.map((w) => {
          if (tx.type === 'expense' && w.id === tx.walletId) {
            return { ...w, balance: w.balance - tx.amount };
          }
          if (tx.type === 'income' && w.id === tx.walletId) {
            return { ...w, balance: w.balance + tx.amount };
          }
          if (tx.type === 'transfer') {
            if (w.id === tx.walletId) return { ...w, balance: w.balance - tx.amount };
            if (w.id === tx.toWalletId) return { ...w, balance: w.balance + tx.amount };
          }
          return w;
        })
      );

      // Persistensi lokal dulu, lalu antrekan sinkronisasi ke Firebase.
      try {
        await dbRepository.addTransaction(newTx);
        await queueCloudOp('transactions', 'upsert', newTx.id, newTx);
      } catch (err) {
        console.error('Failed to persist transaction:', err);
      }
    },
    [queueCloudOp]
  );

  /**
   * 2. Hapus Transaksi Secara Optimistik & Instan
   */
  const deleteTransaction = useCallback(
    async (id: string) => {
      const targetTx = transactions.find((t) => t.id === id);
      if (!targetTx) return;

      // OPTIMISTIC STATE UPDATE
      setTransactions((prev) => prev.filter((t) => t.id !== id));

      setWallets((prev) =>
        prev.map((w) => {
          if (targetTx.type === 'expense' && w.id === targetTx.walletId) {
            return { ...w, balance: w.balance + targetTx.amount };
          }
          if (targetTx.type === 'income' && w.id === targetTx.walletId) {
            return { ...w, balance: w.balance - targetTx.amount };
          }
          if (targetTx.type === 'transfer') {
            if (w.id === targetTx.walletId) return { ...w, balance: w.balance + targetTx.amount };
            if (w.id === targetTx.toWalletId) return { ...w, balance: w.balance - targetTx.amount };
          }
          return w;
        })
      );

      // Persistensi lokal lalu antrekan penghapusan ke Firebase.
      try {
        await dbRepository.deleteTransaction(id);
        await queueCloudOp('transactions', 'delete', id, targetTx);
      } catch (err) {
        console.error('Failed to persist delete transaction:', err);
      }
    },
    [queueCloudOp, transactions]
  );

  /**
   * 3. Update Pagu Kategori Secara Optimistik & Instan
   */
  const updateCategoryBudget = useCallback(
    async (categoryId: string, monthlyBudget: number) => {
      // OPTIMISTIC UPDATE
      setCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? { ...c, monthlyBudget } : c))
      );

      try {
        await dbRepository.updateCategoryBudget(categoryId, monthlyBudget);
        const existing = categories.find((c) => c.id === categoryId);
        if (existing) {
          await queueCloudOp('categories', 'upsert', categoryId, {
            ...existing,
            monthlyBudget,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Failed to update category budget:', err);
      }
    },
    [categories, queueCloudOp]
  );

  /**
   * 4. Ubah Detail Kategori (Nama, Warna, Ikon)
   */
  const updateCategory = useCallback(
    async (categoryId: string, updates: Partial<Category>) => {
      setCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? { ...c, ...updates } : c))
      );

      try {
        await dbRepository.updateCategory(categoryId, updates);
        const existing = categories.find((c) => c.id === categoryId);
        if (existing) {
          await queueCloudOp('categories', 'upsert', categoryId, {
            ...existing,
            ...updates,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Failed to update category:', err);
      }
    },
    [categories, queueCloudOp]
  );

  /**
   * 5. Tambah Kategori Baru Secara Optimistik & Instan
   */
  const addCategory = useCallback(
    async (cat: Omit<Category, 'id' | 'updatedAt'>) => {
      const id = `c_custom_${Date.now()}`;
      const now = new Date().toISOString();
      const newCat: Category = { ...cat, id, updatedAt: now };

      // OPTIMISTIC UPDATE
      setCategories((prev) => [...prev, newCat]);

      try {
        await dbRepository.addCategory(newCat);
        await queueCloudOp('categories', 'upsert', newCat.id, newCat);
      } catch (err) {
        console.error('Failed to add category:', err);
      }
      return newCat;
    },
    [queueCloudOp]
  );

  /**
   * 6. Hapus Kategori Secara Optimistik & Instan
   */
  const deleteCategory = useCallback(
    async (categoryId: string) => {
      // OPTIMISTIC UPDATE
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));

      try {
        await dbRepository.deleteCategory(categoryId);
        await queueCloudOp('categories', 'delete', categoryId, null);
      } catch (err) {
        console.error('Failed to delete category:', err);
      }
    },
    [queueCloudOp]
  );

  /**
   * 7. Kelola Dompet: Tambah Dompet Baru
   */
  const addWallet = useCallback(
    async (walletData: Omit<Wallet, 'id' | 'updatedAt'>) => {
      const id = `w_custom_${Date.now()}`;
      const now = new Date().toISOString();
      const newWallet: Wallet = { ...walletData, id, updatedAt: now };

      // OPTIMISTIC UPDATE
      setWallets((prev) => [...prev, newWallet]);

      try {
        await dbRepository.addWallet(newWallet);
        await queueCloudOp('wallets', 'upsert', newWallet.id, newWallet);
      } catch (err) {
        console.error('Failed to add wallet:', err);
      }
      return newWallet;
    },
    [queueCloudOp]
  );

  /**
   * 8. Kelola Dompet: Ubah Dompet (Nama, Saldo, Status Aktif)
   */
  const updateWallet = useCallback(
    async (walletId: string, updates: Partial<Wallet>) => {
      // OPTIMISTIC UPDATE
      setWallets((prev) =>
        prev.map((w) => (w.id === walletId ? { ...w, ...updates } : w))
      );

      try {
        await dbRepository.updateWallet(walletId, updates);
        const existing = wallets.find((w) => w.id === walletId);
        if (existing) {
          await queueCloudOp('wallets', 'upsert', walletId, {
            ...existing,
            ...updates,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Failed to update wallet:', err);
      }
    },
    [queueCloudOp, wallets]
  );

  /**
   * 9. Kelola Dompet: Hapus Dompet
   */
  const deleteWallet = useCallback(
    async (walletId: string) => {
      // OPTIMISTIC UPDATE
      setWallets((prev) => prev.filter((w) => w.id !== walletId));

      try {
        await dbRepository.deleteWallet(walletId);
        await queueCloudOp('wallets', 'delete', walletId, null);
      } catch (err) {
        console.error('Failed to delete wallet:', err);
      }
    },
    [queueCloudOp]
  );

  /**
   * 10. Nol-kan Seluruh Saldo Dompet Secara Instan & Paralel
   */
  const resetAllWalletBalances = useCallback(async () => {
    // OPTIMISTIC UPDATE
    setWallets((prev) => prev.map((w) => ({ ...w, balance: 0 })));

    try {
      await dbRepository.resetAllWalletBalances();
      const now = new Date().toISOString();
      for (const w of wallets) {
        await queueCloudOp('wallets', 'upsert', w.id, { ...w, balance: 0, updatedAt: now });
      }
    } catch (err) {
      console.error('Failed to reset wallet balances:', err);
    }
  }, [queueCloudOp, wallets]);

  /**
   * Tabungan & Hutang
   */
  const addSavingGoal = useCallback(async (goal: Omit<SavingGoal, 'id' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newGoal: SavingGoal = { ...goal, id: `sg_${Date.now()}`, updatedAt: now };
    setSavingGoals((prev) => [newGoal, ...prev]);
    try {
      await dbRepository.addSavingGoal(newGoal);
      await queueCloudOp('saving_goals', 'upsert', newGoal.id, newGoal);
    } catch (err) {
      console.error('Failed to persist saving goal:', err);
    }
  }, [queueCloudOp]);

  const updateSavingGoalProgress = useCallback(async (id: string, addedAmount: number) => {
    const target = savingGoals.find((g) => g.id === id);
    if (!target) return;
    const updatedGoal: SavingGoal = {
      ...target,
      currentAmount: Math.max(0, target.currentAmount + addedAmount),
      updatedAt: new Date().toISOString(),
    };
    setSavingGoals((prev) => prev.map((g) => (g.id === id ? updatedGoal : g)));
    try {
      await dbRepository.updateSavingGoalProgress(id, addedAmount);
      await queueCloudOp('saving_goals', 'upsert', id, updatedGoal);
    } catch (err) {
      console.error('Failed to persist saving goal progress:', err);
    }
  }, [queueCloudOp, savingGoals]);

  const deleteSavingGoal = useCallback(async (id: string) => {
    setSavingGoals((prev) => prev.filter((g) => g.id !== id));
    try {
      await dbRepository.deleteSavingGoal(id);
      await queueCloudOp('saving_goals', 'delete', id, null);
    } catch (err) {
      console.error('Failed to persist delete saving goal:', err);
    }
  }, [queueCloudOp]);

  const addDebt = useCallback(async (debt: Omit<Debt, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newDebt: Debt = { ...debt, id: `d_${Date.now()}`, createdAt: now, updatedAt: now };
    setDebts((prev) => [newDebt, ...prev]);
    try {
      await dbRepository.addDebt(newDebt);
      await queueCloudOp('debts', 'upsert', newDebt.id, newDebt);
    } catch (err) {
      console.error('Failed to persist debt:', err);
    }
  }, [queueCloudOp]);

  const settleDebt = useCallback(async (id: string) => {
    const target = debts.find((d) => d.id === id);
    if (!target) return;
    const updatedDebt: Debt = {
      ...target,
      isSettled: true,
      remainingAmount: 0,
      updatedAt: new Date().toISOString(),
    };
    setDebts((prev) => prev.map((d) => (d.id === id ? updatedDebt : d)));
    try {
      await dbRepository.settleDebt(id);
      await queueCloudOp('debts', 'upsert', id, updatedDebt);
    } catch (err) {
      console.error('Failed to persist settle debt:', err);
    }
  }, [queueCloudOp, debts]);

  const deleteDebt = useCallback(async (id: string) => {
    setDebts((prev) => prev.filter((d) => d.id !== id));
    try {
      await dbRepository.deleteDebt(id);
      await queueCloudOp('debts', 'delete', id, null);
    } catch (err) {
      console.error('Failed to persist delete debt:', err);
    }
  }, [queueCloudOp]);

  /**
   * 8. CRUD Pagu Anggaran (Budget Plans) Fleksibel & Independen
   */
  const syncCategoryBudgets = useCallback(
    async (allocations: { [catId: string]: number }) => {
      const changed = categories.filter(
        (c) => c.type === 'expense' && (c.monthlyBudget || 0) !== (allocations[c.id] || 0)
      );
      if (changed.length === 0) return;
      setCategories((prev) =>
        prev.map((c) =>
          c.type === 'expense' ? { ...c, monthlyBudget: allocations[c.id] || 0 } : c
        )
      );
      await Promise.all(
        changed.map(async (c) => {
          const value = allocations[c.id] || 0;
          await dbRepository.updateCategoryBudget(c.id, value);
        })
      );
      for (const c of changed) {
        const value = allocations[c.id] || 0;
        await queueCloudOp('categories', 'upsert', c.id, {
          ...c,
          monthlyBudget: value,
          updatedAt: new Date().toISOString(),
        });
      }
    },
    [categories, queueCloudOp]
  );

  const addBudgetPlan = useCallback(
    async (plan: BudgetPlan) => {
      const allocations = sanitizeAllocations(plan.allocations);
      const normalized: BudgetPlan = {
        ...plan,
        name: plan.name.trim(),
        description: plan.description?.trim() || undefined,
        allocations,
        totalBudget: sumAllocations(allocations),
        durationDays: getDurationDays(plan.startDate, plan.endDate),
        archived: Boolean(plan.archived),
      };

      const validationError = validateBudgetPlanInput(normalized);
      if (validationError) {
        throw new Error(validationError);
      }

      setBudgetPlans((prev) => {
        const next = normalized.isActive
          ? prev.map((p) => ({ ...p, isActive: false }))
          : prev;
        return [normalized, ...next];
      });

      const deactivateIds = normalized.isActive
        ? budgetPlans.filter((p) => p.isActive && p.id !== normalized.id).map((p) => p.id)
        : [];
      await dbRepository.addBudgetPlan(normalized);
      await queueCloudOp('budget_plans', 'upsert', normalized.id, normalized, { deactivateIds });
      if (normalized.isActive) {
        await syncCategoryBudgets(normalized.allocations);
      }
    },
    [queueCloudOp, budgetPlans, syncCategoryBudgets]
  );

  const updateBudgetPlan = useCallback(
    async (id: string, updates: Partial<BudgetPlan>) => {
      const existing = budgetPlans.find((p) => p.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const nextAllocations =
        updates.allocations !== undefined
          ? sanitizeAllocations(updates.allocations)
          : existing.allocations;
      const nextName = (updates.name ?? existing.name).trim();
      const nextStart = updates.startDate ?? existing.startDate;
      const nextEnd = updates.endDate ?? existing.endDate;

      const validationError = validateBudgetPlanInput({
        name: nextName,
        startDate: nextStart,
        endDate: nextEnd,
        allocations: nextAllocations,
      });
      if (validationError) {
        throw new Error(validationError);
      }

      const normalizedUpdates: Partial<BudgetPlan> = {
        ...updates,
        ...(updates.name !== undefined ? { name: nextName } : {}),
        ...(updates.description !== undefined
          ? { description: updates.description?.trim() || undefined }
          : {}),
        ...(updates.startDate !== undefined || updates.endDate !== undefined
          ? {
              startDate: nextStart,
              endDate: nextEnd,
              durationDays: getDurationDays(nextStart, nextEnd),
            }
          : {}),
        ...(updates.allocations !== undefined
          ? { allocations: nextAllocations, totalBudget: sumAllocations(nextAllocations) }
          : {}),
        updatedAt: now,
      };

      const effectiveUpdates: Partial<BudgetPlan> = {
        ...normalizedUpdates,
        ...(normalizedUpdates.archived ? { isActive: false } : {}),
      };

      const deactivateIds = effectiveUpdates.isActive
        ? budgetPlans.filter((p) => p.isActive && p.id !== id).map((p) => p.id)
        : [];

      setBudgetPlans((prev) =>
        prev.map((p) => {
          if (p.id === id) {
            return { ...p, ...effectiveUpdates };
          }
          if (effectiveUpdates.isActive) {
            return { ...p, isActive: false };
          }
          return p;
        })
      );

      await dbRepository.updateBudgetPlan(id, effectiveUpdates);
      await queueCloudOp(
        'budget_plans',
        'upsert',
        id,
        {
          ...existing,
          ...effectiveUpdates,
          updatedAt: now,
        },
        { deactivateIds }
      );

      const stillSelected = effectiveUpdates.isActive ?? (existing.isActive && !effectiveUpdates.archived);
      if (updates.allocations !== undefined && stillSelected) {
        await syncCategoryBudgets(nextAllocations);
      }
    },
    [queueCloudOp, budgetPlans, syncCategoryBudgets]
  );

  const deleteBudgetPlan = useCallback(
    async (id: string) => {
      setBudgetPlans((prev) => prev.filter((p) => p.id !== id));
      await dbRepository.deleteBudgetPlan(id);
      await queueCloudOp('budget_plans', 'delete', id, null);
    },
    [queueCloudOp]
  );

  const setActiveBudgetPlanId = useCallback(
    async (id: string) => {
      const target = budgetPlans.find((p) => p.id === id);
      if (!target || target.archived) return;

      const deactivateIds = budgetPlans
        .filter((p) => p.isActive && p.id !== id)
        .map((p) => p.id);

      setBudgetPlans((prev) =>
        prev.map((p) => ({ ...p, isActive: p.id === id }))
      );

      await dbRepository.updateBudgetPlan(id, { isActive: true });
      await queueCloudOp(
        'budget_plans',
        'upsert',
        id,
        { ...target, isActive: true },
        { deactivateIds }
      );
      if (target.allocations) {
        await syncCategoryBudgets(target.allocations);
      }
    },
    [queueCloudOp, budgetPlans, syncCategoryBudgets]
  );

  return (
    <MoneyContext.Provider
      value={{
        loading,
        error,
        wallets,
        categories,
        transactions,
        currentMonthTransactions,
        budgetPlans,
        activeBudgetPlan,
        savingGoals,
        debts,
        overview,
        budgetProgress,
        refresh,
        addTransaction,
        deleteTransaction,
        updateCategoryBudget,
        updateCategory,
        deleteCategory,
        addCategory,
        updateWallet,
        addWallet,
        deleteWallet,
        resetAllWalletBalances,
        addBudgetPlan,
        updateBudgetPlan,
        deleteBudgetPlan,
        setActiveBudgetPlanId,
        addSavingGoal,
        updateSavingGoalProgress,
        deleteSavingGoal,
        addDebt,
        settleDebt,
        deleteDebt,
      }}
    >
      {children}
    </MoneyContext.Provider>
  );
}

export function useMoney() {
  const context = useContext(MoneyContext);
  if (!context) {
    throw new Error('useMoney must be used within a MoneyProvider');
  }
  return context;
}

