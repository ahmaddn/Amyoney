import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { dbRepository, initDatabase } from '@/db/database';
import { firestoreService } from '@/services/firestore-service';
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
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgetPlans, setBudgetPlans] = useState<BudgetPlan[]>([]);
  const [savingGoals, setSavingGoals] = useState<SavingGoal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error] = useState<string | null>(null);

  const reloadData = useCallback(async () => {
    try {
      await initDatabase();
      const [w, c, t, bp, sg, d] = await Promise.all([
        dbRepository.getWallets(),
        dbRepository.getCategories(),
        dbRepository.getTransactions(5000),
        dbRepository.getBudgetPlans(),
        dbRepository.getSavingGoals(),
        dbRepository.getDebts(),
      ]);
      setWallets(w);
      setCategories(c);
      setTransactions(t);
      setBudgetPlans(bp);
      setSavingGoals(sg);
      setDebts(d);
    } finally {
      setLoading(false);
    }
  }, []);

  // Sinkronisasi data awal & Firestore listener jika user login
  useEffect(() => {
    let unsubWallets = () => {};
    let unsubCategories = () => {};
    let unsubTransactions = () => {};
    let unsubBudgetPlans = () => {};

    if (!user) {
      reloadData();
      return;
    }

    setLoading(true);
    // Muat data lokal dulu agar instan muncul
    reloadData().then(() => {
      unsubWallets = firestoreService.subscribeWallets(user.uid, (w) => {
        if (w.length === 0) {
          firestoreService.seedInitialUserData(user.uid);
        } else {
          setWallets(w);
        }
      });

      unsubCategories = firestoreService.subscribeCategories(user.uid, (c) => {
        setCategories(c);
      });

      unsubTransactions = firestoreService.subscribeTransactions(user.uid, (t) => {
        setTransactions(t);
        setLoading(false);
      });

      unsubBudgetPlans = firestoreService.subscribeBudgetPlans(user.uid, (bp) => {
        setBudgetPlans(bp);
      });
    });

    return () => {
      unsubWallets();
      unsubCategories();
      unsubTransactions();
      unsubBudgetPlans();
    };
  }, [user, reloadData]);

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

      // Persistence di latar belakang ke SQLite & Firestore
      try {
        await dbRepository.addTransaction(tx);
        if (user) {
          await firestoreService.addTransaction(user.uid, newTx, wallets);
        }
      } catch (err) {
        console.error('Failed to persist transaction:', err);
      }
    },
    [user, wallets]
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

      // Background persistence
      try {
        await dbRepository.deleteTransaction(id);
        if (user) {
          await firestoreService.deleteTransaction(user.uid, targetTx, wallets);
        }
      } catch (err) {
        console.error('Failed to persist delete transaction:', err);
      }
    },
    [user, transactions, wallets]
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
        if (user) {
          await firestoreService.updateCategoryBudget(user.uid, categoryId, monthlyBudget);
        }
      } catch (err) {
        console.error('Failed to update category budget:', err);
      }
    },
    [user]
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
        if (user) {
          await firestoreService.updateCategory(user.uid, categoryId, updates);
        }
      } catch (err) {
        console.error('Failed to update category:', err);
      }
    },
    [user]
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
        if (user) {
          await firestoreService.addCategory(user.uid, newCat);
        }
      } catch (err) {
        console.error('Failed to add category:', err);
      }
      return newCat;
    },
    [user]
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
        if (user) {
          await firestoreService.deleteCategory(user.uid, categoryId);
        }
      } catch (err) {
        console.error('Failed to delete category:', err);
      }
    },
    [user]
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
        if (user) {
          await firestoreService.addWallet(user.uid, newWallet);
        }
      } catch (err) {
        console.error('Failed to add wallet:', err);
      }
      return newWallet;
    },
    [user]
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
        if (user) {
          await firestoreService.updateWallet(user.uid, walletId, updates);
        }
      } catch (err) {
        console.error('Failed to update wallet:', err);
      }
    },
    [user]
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
        if (user) {
          await firestoreService.deleteWallet(user.uid, walletId);
        }
      } catch (err) {
        console.error('Failed to delete wallet:', err);
      }
    },
    [user]
  );

  /**
   * 10. Nol-kan Seluruh Saldo Dompet Secara Instan & Paralel
   */
  const resetAllWalletBalances = useCallback(async () => {
    // OPTIMISTIC UPDATE
    setWallets((prev) => prev.map((w) => ({ ...w, balance: 0 })));

    try {
      await dbRepository.resetAllWalletBalances();
      if (user) {
        await firestoreService.resetAllWalletBalances(user.uid, wallets);
      }
    } catch (err) {
      console.error('Failed to reset wallet balances:', err);
    }
  }, [user, wallets]);

  /**
   * Tabungan & Hutang
   */
  const addSavingGoal = useCallback(async (goal: Omit<SavingGoal, 'id' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newGoal: SavingGoal = { ...goal, id: `sg_${Date.now()}`, updatedAt: now };
    setSavingGoals((prev) => [newGoal, ...prev]);
    await dbRepository.addSavingGoal(newGoal);
  }, []);

  const updateSavingGoalProgress = useCallback(async (id: string, addedAmount: number) => {
    setSavingGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, currentAmount: Math.max(0, g.currentAmount + addedAmount) } : g))
    );
    await dbRepository.updateSavingGoalProgress(id, addedAmount);
  }, []);

  const deleteSavingGoal = useCallback(async (id: string) => {
    setSavingGoals((prev) => prev.filter((g) => g.id !== id));
    await dbRepository.deleteSavingGoal(id);
  }, []);

  const addDebt = useCallback(async (debt: Omit<Debt, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newDebt: Debt = { ...debt, id: `d_${Date.now()}`, createdAt: now, updatedAt: now };
    setDebts((prev) => [newDebt, ...prev]);
    await dbRepository.addDebt(newDebt);
  }, []);

  const settleDebt = useCallback(async (id: string) => {
    setDebts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, isSettled: true, remainingAmount: 0 } : d))
    );
    await dbRepository.settleDebt(id);
  }, []);

  const deleteDebt = useCallback(async (id: string) => {
    setDebts((prev) => prev.filter((d) => d.id !== id));
    await dbRepository.deleteDebt(id);
  }, []);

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
          if (user) {
            await firestoreService.updateCategoryBudget(user.uid, c.id, value);
          }
        })
      );
    },
    [categories, user]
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
      if (user) {
        await firestoreService.setBudgetPlan(user.uid, normalized, deactivateIds);
      }
      if (normalized.isActive) {
        await syncCategoryBudgets(normalized.allocations);
      }
    },
    [user, budgetPlans, syncCategoryBudgets]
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
      if (user) {
        await firestoreService.setBudgetPlan(
          user.uid,
          {
            ...existing,
            ...effectiveUpdates,
            updatedAt: now,
          },
          deactivateIds
        );
      }

      const stillSelected = effectiveUpdates.isActive ?? (existing.isActive && !effectiveUpdates.archived);
      if (updates.allocations !== undefined && stillSelected) {
        await syncCategoryBudgets(nextAllocations);
      }
    },
    [user, budgetPlans, syncCategoryBudgets]
  );

  const deleteBudgetPlan = useCallback(
    async (id: string) => {
      setBudgetPlans((prev) => prev.filter((p) => p.id !== id));
      await dbRepository.deleteBudgetPlan(id);
      if (user) {
        await firestoreService.deleteBudgetPlan(user.uid, id);
      }
    },
    [user]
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
      if (user) {
        await firestoreService.setBudgetPlan(user.uid, { ...target, isActive: true }, deactivateIds);
      }
      if (target.allocations) {
        await syncCategoryBudgets(target.allocations);
      }
    },
    [user, budgetPlans, syncCategoryBudgets]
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
        refresh: reloadData,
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

