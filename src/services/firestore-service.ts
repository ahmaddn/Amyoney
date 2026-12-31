import {
  collection,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { firestore } from './firebase';
import { BudgetPlan, Category, Debt, SavingGoal, Transaction, Wallet } from '@/types/money';
import { EXPANDED_DEFAULT_EXPENSES, EXPANDED_DEFAULT_INCOMES } from '@/constants/default-categories';

export interface CloudSnapshotMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export const firestoreService = {
  // Ambil seluruh koleksi milik user sekali jalan (untuk refresh / sinkronisasi manual).
  // Gagal total bila jaringan tidak tersedia, sehingga data lokal tidak pernah tersentuh.
  async fetchAllCollections(uid: string) {
    const entities = [
      'wallets',
      'categories',
      'transactions',
      'budget_plans',
      'saving_goals',
      'debts',
    ] as const;
    const result: Partial<Record<(typeof entities)[number], { items: any[]; fromCache: boolean }>> = {};
    await Promise.all(
      entities.map(async (name) => {
        const snap = await getDocs(collection(firestore, `users/${uid}/${name}`));
        result[name] = {
          items: snap.docs.map((d) => d.data()),
          fromCache: Boolean(snap.metadata?.fromCache),
        };
      })
    );
    return result as Record<(typeof entities)[number], { items: any[]; fromCache: boolean }>;
  },

  // Listener Realtime Budget Plans
  subscribeBudgetPlans(
    uid: string,
    onUpdate: (plans: BudgetPlan[], meta: CloudSnapshotMeta) => void
  ) {
    const colRef = collection(firestore, `users/${uid}/budget_plans`);
    const q = query(colRef, orderBy('startDate', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as BudgetPlan);
        onUpdate(items, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
        });
      },
      (error) => {
        console.warn('Firestore budget_plans listener error:', error.message);
      }
    );
  },

  // Tambah / Update Budget Plan (sanitasi undefined agar aman untuk Firestore)
  async setBudgetPlan(uid: string, plan: BudgetPlan, deactivateIds: string[] = []) {
    const payload = {
      ...plan,
      description: plan.description?.trim() ? plan.description.trim() : null,
      archived: Boolean(plan.archived),
    };
    if (deactivateIds.length === 0) {
      const docRef = doc(collection(firestore, `users/${uid}/budget_plans`), plan.id);
      await setDoc(docRef, payload, { merge: true });
      return;
    }

    const batch = writeBatch(firestore);
    const colRef = collection(firestore, `users/${uid}/budget_plans`);
    for (const otherId of deactivateIds) {
      if (otherId !== plan.id) {
        batch.set(doc(colRef, otherId), { isActive: false }, { merge: true });
      }
    }
    batch.set(doc(colRef, plan.id), payload, { merge: true });
    await batch.commit();
  },

  // Hapus Budget Plan
  async deleteBudgetPlan(uid: string, planId: string) {
    const docRef = doc(collection(firestore, `users/${uid}/budget_plans`), planId);
    await deleteDoc(docRef);
  },

  // Listener Realtime Wallets
  subscribeWallets(
    uid: string,
    onUpdate: (wallets: Wallet[], meta: CloudSnapshotMeta) => void
  ) {
    const colRef = collection(firestore, `users/${uid}/wallets`);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as Wallet);
        onUpdate(items, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
        });
      },
      (error) => {
        console.warn('Firestore wallets listener error:', error.message);
      }
    );
  },

  // Listener Realtime Categories
  subscribeCategories(
    uid: string,
    onUpdate: (categories: Category[], meta: CloudSnapshotMeta) => void
  ) {
    const colRef = collection(firestore, `users/${uid}/categories`);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as Category);
        onUpdate(items, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
        });
      },
      (error) => {
        console.warn('Firestore categories listener error:', error.message);
      }
    );
  },

  // Listener Realtime Transactions
  subscribeTransactions(
    uid: string,
    onUpdate: (transactions: Transaction[], meta: CloudSnapshotMeta) => void
  ) {
    const colRef = collection(firestore, `users/${uid}/transactions`);
    const q = query(colRef, orderBy('date', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as Transaction);
        onUpdate(items, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
        });
      },
      (error) => {
        console.warn('Firestore transactions listener error:', error.message);
      }
    );
  },

  // Kategori default untuk akun yang belum memiliki kategori sama sekali.
  // Tidak membuat dompet, transaksi, saldo, anggaran, tabungan, atau hutang contoh.
  async ensureDefaultCategories(uid: string) {
    const colRef = collection(firestore, `users/${uid}/categories`);
    const snapshot = await getDocs(colRef);
    if (!snapshot.empty) return;

    const now = new Date().toISOString();
    const batch = writeBatch(firestore);

    EXPANDED_DEFAULT_EXPENSES.forEach((def, idx) => {
      const c: Category = {
        id: `c_exp_${idx + 1}`,
        name: def.name,
        type: 'expense',
        icon: def.icon,
        color: def.color,
        monthlyBudget: 0,
        updatedAt: now,
      };
      batch.set(doc(collection(firestore, `users/${uid}/categories`), c.id), c);
    });

    EXPANDED_DEFAULT_INCOMES.forEach((def, idx) => {
      const c: Category = {
        id: `c_inc_${idx + 1}`,
        name: def.name,
        type: 'income',
        icon: def.icon,
        color: def.color,
        monthlyBudget: 0,
        updatedAt: now,
      };
      batch.set(doc(collection(firestore, `users/${uid}/categories`), c.id), c);
    });

    await batch.commit();
  },

  // Hapus data contoh lama yang mungkin sempat tersinkron ke cloud.
  // Hanya dokumen dengan ID dan isi seed yang persis sama yang dihapus.
  async cleanupDummyData(uid: string) {
    const checks: { path: string; match: (data: any) => boolean }[] = [
      {
        path: `users/${uid}/transactions/tx_init_1`,
        match: (d) => d.amount === 45000 && d.note === 'Makan Siang',
      },
      {
        path: `users/${uid}/transactions/tx_init_2`,
        match: (d) => d.amount === 25000 && d.note === 'Ongkos Transport',
      },
      {
        path: `users/${uid}/saving_goals/sg_1`,
        match: (d) => d.name === 'Dana Darurat 3 Bulan',
      },
      {
        path: `users/${uid}/saving_goals/sg_2`,
        match: (d) => d.name === 'Beli Laptop Kerja',
      },
      {
        path: `users/${uid}/debts/d_1`,
        match: (d) => d.personName === 'Rian Pratama',
      },
      {
        path: `users/${uid}/debts/d_2`,
        match: (d) => d.personName === 'Dimas Kurnia',
      },
    ];

    const batch = writeBatch(firestore);
    let deletes = 0;
    for (const check of checks) {
      const snap = await getDoc(doc(firestore, check.path));
      if (snap.exists() && check.match(snap.data())) {
        batch.delete(snap.ref);
        deletes += 1;
      }
    }
    if (deletes > 0) await batch.commit();
  },

  // Listener Realtime Target Tabungan
  subscribeSavingGoals(
    uid: string,
    onUpdate: (goals: SavingGoal[], meta: CloudSnapshotMeta) => void
  ) {
    const colRef = collection(firestore, `users/${uid}/saving_goals`);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as SavingGoal);
        onUpdate(items, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
        });
      },
      (error) => {
        console.warn('Firestore saving_goals listener error:', error.message);
      }
    );
  },

  async setSavingGoal(uid: string, goal: SavingGoal) {
    const ref = doc(collection(firestore, `users/${uid}/saving_goals`), goal.id);
    await setDoc(ref, goal);
  },

  async deleteSavingGoal(uid: string, goalId: string) {
    const ref = doc(collection(firestore, `users/${uid}/saving_goals`), goalId);
    await deleteDoc(ref);
  },

  // Listener Realtime Buku Hutang & Piutang
  subscribeDebts(
    uid: string,
    onUpdate: (debts: Debt[], meta: CloudSnapshotMeta) => void
  ) {
    const colRef = collection(firestore, `users/${uid}/debts`);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as Debt);
        onUpdate(items, {
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
        });
      },
      (error) => {
        console.warn('Firestore debts listener error:', error.message);
      }
    );
  },

  async setDebt(uid: string, debt: Debt) {
    const ref = doc(collection(firestore, `users/${uid}/debts`), debt.id);
    await setDoc(ref, debt);
  },

  async deleteDebt(uid: string, debtId: string) {
    const ref = doc(collection(firestore, `users/${uid}/debts`), debtId);
    await deleteDoc(ref);
  },

  // Tambah kategori kustom
  async addCategory(uid: string, category: Category) {
    const cRef = doc(collection(firestore, `users/${uid}/categories`), category.id);
    await setDoc(cRef, category);
  },

  // Reset saldo seluruh dompet ke 0
  async resetAllWalletBalances(uid: string, wallets: Wallet[]) {
    const batch = writeBatch(firestore);
    const now = new Date().toISOString();
    for (const w of wallets) {
      const wRef = doc(collection(firestore, `users/${uid}/wallets`), w.id);
      batch.update(wRef, { balance: 0, updatedAt: now });
    }
    await batch.commit();
  },

  // Simpan transaksi baru dan sesuaikan saldo dompet.
  // Memakai increment agar dua transaksi beruntun tidak saling menimpa saldo.
  async addTransaction(uid: string, tx: Transaction, _wallets: Wallet[] = []) {
    const batch = writeBatch(firestore);
    const txRef = doc(collection(firestore, `users/${uid}/transactions`), tx.id);
    batch.set(txRef, tx);

    const now = new Date().toISOString();
    if (tx.type === 'expense') {
      const wRef = doc(collection(firestore, `users/${uid}/wallets`), tx.walletId);
      batch.update(wRef, { balance: increment(-tx.amount), updatedAt: now });
    } else if (tx.type === 'income') {
      const wRef = doc(collection(firestore, `users/${uid}/wallets`), tx.walletId);
      batch.update(wRef, { balance: increment(tx.amount), updatedAt: now });
    } else if (tx.type === 'transfer' && tx.toWalletId) {
      const fromRef = doc(collection(firestore, `users/${uid}/wallets`), tx.walletId);
      batch.update(fromRef, { balance: increment(-tx.amount), updatedAt: now });
      const toRef = doc(collection(firestore, `users/${uid}/wallets`), tx.toWalletId);
      batch.update(toRef, { balance: increment(tx.amount), updatedAt: now });
    }

    await batch.commit();
  },

  // Hapus transaksi dan kembalikan saldo dompet (memakai increment)
  async deleteTransaction(uid: string, tx: Transaction, _wallets: Wallet[] = []) {
    const batch = writeBatch(firestore);
    const txRef = doc(collection(firestore, `users/${uid}/transactions`), tx.id);
    batch.delete(txRef);

    const now = new Date().toISOString();
    if (tx.type === 'expense') {
      const wRef = doc(collection(firestore, `users/${uid}/wallets`), tx.walletId);
      batch.update(wRef, { balance: increment(tx.amount), updatedAt: now });
    } else if (tx.type === 'income') {
      const wRef = doc(collection(firestore, `users/${uid}/wallets`), tx.walletId);
      batch.update(wRef, { balance: increment(-tx.amount), updatedAt: now });
    } else if (tx.type === 'transfer' && tx.toWalletId) {
      const fromRef = doc(collection(firestore, `users/${uid}/wallets`), tx.walletId);
      batch.update(fromRef, { balance: increment(tx.amount), updatedAt: now });
      const toRef = doc(collection(firestore, `users/${uid}/wallets`), tx.toWalletId);
      batch.update(toRef, { balance: increment(-tx.amount), updatedAt: now });
    }

    await batch.commit();
  },

  // Operasi idempoten untuk pemutaran ulang outbox (aman bila diulang setelah putus koneksi)
  async setTransactionDoc(uid: string, tx: Transaction) {
    const ref = doc(collection(firestore, `users/${uid}/transactions`), tx.id);
    await setDoc(ref, tx);
  },

  async deleteTransactionDoc(uid: string, txId: string) {
    const ref = doc(collection(firestore, `users/${uid}/transactions`), txId);
    await deleteDoc(ref);
  },

  async setWallet(uid: string, wallet: Wallet) {
    const ref = doc(collection(firestore, `users/${uid}/wallets`), wallet.id);
    await setDoc(ref, wallet);
  },

  // Update data dompet (nama, saldo, warna, isActive)
  async updateWallet(uid: string, walletId: string, updates: Partial<Wallet>) {
    const wRef = doc(collection(firestore, `users/${uid}/wallets`), walletId);
    await setDoc(wRef, { ...updates, updatedAt: new Date().toISOString() }, { merge: true });
  },

  // Tambah dompet baru
  async addWallet(uid: string, wallet: Wallet) {
    const wRef = doc(collection(firestore, `users/${uid}/wallets`), wallet.id);
    await setDoc(wRef, wallet);
  },

  // Hapus dompet
  async deleteWallet(uid: string, walletId: string) {
    const wRef = doc(collection(firestore, `users/${uid}/wallets`), walletId);
    await deleteDoc(wRef);
  },

  // Hapus kategori
  async deleteCategory(uid: string, categoryId: string) {
    const cRef = doc(collection(firestore, `users/${uid}/categories`), categoryId);
    await deleteDoc(cRef);
  },

  // Update target pagu bulanan kategori
  async updateCategoryBudget(uid: string, categoryId: string, monthlyBudget: number) {
    const cRef = doc(collection(firestore, `users/${uid}/categories`), categoryId);
    await setDoc(cRef, { monthlyBudget, updatedAt: new Date().toISOString() }, { merge: true });
  },

  // Update data kategori (nama, ikon, warna, budget)
  async updateCategory(uid: string, categoryId: string, updates: Partial<Category>) {
    const cRef = doc(collection(firestore, `users/${uid}/categories`), categoryId);
    await setDoc(cRef, { ...updates, updatedAt: new Date().toISOString() }, { merge: true });
  },
};
