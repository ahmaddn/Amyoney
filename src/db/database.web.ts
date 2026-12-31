import { BudgetPlan, Category, Transaction, Wallet } from '@/types/money';
import { EXPANDED_DEFAULT_EXPENSES, EXPANDED_DEFAULT_INCOMES } from '@/constants/default-categories';

// Penyimpanan web: data disimpan ke localStorage agar tidak hilang saat halaman dimuat ulang.
// Setiap pengguna (tamu atau akun) memakai kunci penyimpanan sendiri.
const LEGACY_STORAGE_KEY = 'amyoney_web_db_v1';
const STORAGE_PREFIX = 'amyoney_web_db_v2';

interface OutboxEntry {
  id: string;
  entity: string;
  op: 'upsert' | 'delete';
  recordId: string;
  payload: string;
  createdAt: string;
}

interface WebStore {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgetPlans: BudgetPlan[];
  savingGoals: any[];
  debts: any[];
  outbox: OutboxEntry[];
  cloudIds: { [entity: string]: string[] };
}

function emptyStore(): WebStore {
  return {
    wallets: [],
    categories: [],
    transactions: [],
    budgetPlans: [],
    savingGoals: [],
    debts: [],
    outbox: [],
    cloudIds: {},
  };
}

let currentScope = 'guest';
let storageKey = STORAGE_PREFIX;
let storage: WebStore = emptyStore();
let hydrated = false;

export function setDatabaseScope(scope: string) {
  currentScope = scope && scope.trim() ? scope.trim() : 'guest';
  const safeScope = currentScope.replace(/[^a-zA-Z0-9_]/g, '_');
  storageKey = currentScope === 'guest' ? STORAGE_PREFIX : `${STORAGE_PREFIX}_${safeScope}`;
  storage = emptyStore();
  hydrated = false;
}

export function getCurrentDatabaseScope(): string {
  return currentScope;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function persist() {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(storage));
  } catch {
    // Penyimpanan penuh atau diblokir: biarkan data tetap di memori.
  }
}

function defaultCategories(): Category[] {
  const now = new Date().toISOString();
  const cats: Category[] = [];
  EXPANDED_DEFAULT_EXPENSES.forEach((def, idx) => {
    cats.push({
      id: `c_exp_${idx + 1}`,
      name: def.name,
      type: 'expense',
      icon: def.icon,
      color: def.color,
      monthlyBudget: 0,
      updatedAt: now,
    });
  });
  EXPANDED_DEFAULT_INCOMES.forEach((def, idx) => {
    cats.push({
      id: `c_inc_${idx + 1}`,
      name: def.name,
      type: 'income',
      icon: def.icon,
      color: def.color,
      monthlyBudget: 0,
      updatedAt: now,
    });
  });
  return cats;
}

function normalizeStore(parsed: any): WebStore {
  return {
    wallets: Array.isArray(parsed?.wallets) ? parsed.wallets : [],
    categories: Array.isArray(parsed?.categories) ? parsed.categories : [],
    transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
    budgetPlans: Array.isArray(parsed?.budgetPlans) ? parsed.budgetPlans : [],
    savingGoals: Array.isArray(parsed?.savingGoals) ? parsed.savingGoals : [],
    debts: Array.isArray(parsed?.debts) ? parsed.debts : [],
    outbox: Array.isArray(parsed?.outbox) ? parsed.outbox : [],
    cloudIds:
      parsed?.cloudIds && typeof parsed.cloudIds === 'object' && !Array.isArray(parsed.cloudIds)
        ? parsed.cloudIds
        : {},
  };
}

const SEED_WALLETS: Record<string, { name: string; balance: number }> = {
  w_cash: { name: 'Uang Tunai', balance: 500000 },
  w_bank: { name: 'Rekening Bank Utama', balance: 4500000 },
  w_ewallet: { name: 'Dompet Digital', balance: 350000 },
};

function isSeedTransaction(t: any): boolean {
  return (
    (t?.id === 'tx_init_1' && t.amount === 45000 && t.note === 'Makan Siang') ||
    (t?.id === 'tx_init_2' && t.amount === 25000 && t.note === 'Ongkos Transport')
  );
}

/**
 * Bersihkan data contoh dari penyimpanan web tanpa menyentuh transaksi, saldo,
 * tabungan, atau hutang asli yang dibuat pengguna.
 */
function cleanLegacyStore(input: any): WebStore {
  const store = normalizeStore(input);

  // Hapus hanya transaksi seed dengan ID, nominal, dan catatan yang persis sama.
  const removedDummyTransactions = store.transactions.filter(isSeedTransaction);
  store.transactions = store.transactions.filter((t) => !isSeedTransaction(t));

  // Buang saldo awal palsu dari dompet seed lama. Transaksi seed asli tidak
  // pernah mengubah saldo dompet; tetapi sebagian salinan lama mungkin sudah
  // memotong nominalnya. Pilih koreksi yang paling cocok dengan sisa transaksi nyata.
  store.wallets = store.wallets
    .map((w) => {
      const seed = SEED_WALLETS[w.id];
      if (!seed || w.name !== seed.name) return w;

      const remainingEffect = store.transactions.reduce((sum, tx) => {
        if (tx.walletId === w.id) {
          if (tx.type === 'expense') sum -= tx.amount;
          else if (tx.type === 'income') sum += tx.amount;
          else if (tx.type === 'transfer') sum -= tx.amount;
        }
        if (tx.type === 'transfer' && tx.toWalletId === w.id) sum += tx.amount;
        return sum;
      }, 0);

      const seedRefund = removedDummyTransactions.reduce((sum, tx) => {
        if (tx.walletId === w.id) {
          if (tx.type === 'expense') sum += tx.amount;
          else if (tx.type === 'income') sum -= tx.amount;
          else if (tx.type === 'transfer') sum += tx.amount;
        }
        if (tx.type === 'transfer' && tx.toWalletId === w.id) sum -= tx.amount;
        return sum;
      }, 0);

      const withoutRefund = (w.balance || 0) - seed.balance;
      const withRefund = withoutRefund + seedRefund;
      const balance =
        seedRefund !== 0 &&
        Math.abs(withRefund - remainingEffect) < Math.abs(withoutRefund - remainingEffect)
          ? withRefund
          : withoutRefund;

      return { ...w, balance };
    })
    .filter((w) => {
      const isSeedId = Boolean(SEED_WALLETS[w.id]);
      if (!isSeedId) return true;
      const usedInTransactions = store.transactions.some(
        (t) => t.walletId === w.id || t.toWalletId === w.id
      );
      const usedInBudgets = store.budgetPlans.some((p) => Boolean(p.allocations?.[w.id]));
      // Dompet seed yang saldonya nol dan tidak dipakai bisa dihapus.
      return usedInTransactions || usedInBudgets || (w.balance || 0) !== 0;
    });

  // Hapus target tabungan & hutang contoh dengan ID dan nama seed yang persis sama.
  store.savingGoals = store.savingGoals.filter(
    (g) =>
      !(
        (g.id === 'sg_1' && g.name === 'Dana Darurat 3 Bulan') ||
        (g.id === 'sg_2' && g.name === 'Beli Laptop Kerja')
      )
  );
  store.debts = store.debts.filter(
    (d) =>
      !(
        (d.id === 'd_1' && d.personName === 'Rian Pratama') ||
        (d.id === 'd_2' && d.personName === 'Dimas Kurnia')
      )
  );

  // Kategori lama yang tidak punya ikon (seed versi awal) diganti kategori default
  // hanya bila belum ada transaksi yang memakai kategori tersebut.
  const oldSeedCategoryIds = ['c_food', 'c_transport', 'c_bills', 'c_shopping', 'c_salary', 'c_side'];
  const usedCategoryIds = new Set(store.transactions.map((t) => t.categoryId).filter(Boolean));
  const nonSeedCategories = store.categories.filter((c) => !oldSeedCategoryIds.includes(c.id));
  const usedSeedCategories = store.categories.filter(
    (c) => oldSeedCategoryIds.includes(c.id) && usedCategoryIds.has(c.id)
  );
  store.categories =
    nonSeedCategories.length > 0 || usedSeedCategories.length > 0
      ? [...nonSeedCategories, ...usedSeedCategories]
      : defaultCategories();

  return store;
}

function hydrate() {
  if (hydrated) return;
  hydrated = true;
  if (hasLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = normalizeStore(JSON.parse(raw));
        storage = cleanLegacyStore(parsed);
        if (JSON.stringify(storage) !== JSON.stringify(parsed)) persist();
        return;
      }
    } catch {
      // Data tersimpan rusak: lanjutkan ke pembersihan/awal.
    }

    try {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const cleaned = cleanLegacyStore(JSON.parse(legacyRaw));
        if (currentScope === 'guest') {
          storage = cleaned;
          persist();
          return;
        }
        // Untuk akun, hanya tabungan & hutang lokal yang belum punya sinkronisasi
        // cloud yang dibawa SEKALI; akun lain di perangkat ini tidak ikut menerimanya.
        const claimKey = 'amyoney_legacy_local_claimed';
        if (!window.localStorage.getItem(claimKey)) {
          storage.savingGoals = cleaned.savingGoals;
          storage.debts = cleaned.debts;
          window.localStorage.setItem(claimKey, currentScope);
        }
        storage.categories = defaultCategories();
        persist();
        return;
      }
    } catch {
      // Data lama rusak: mulai dari data kosong.
    }
  }

  storage = emptyStore();
  storage.categories = defaultCategories();
  persist();
}

export async function initDatabase(): Promise<void> {
  hydrate();
}

export const dbRepository = {
  async getWallets(): Promise<Wallet[]> {
    hydrate();
    return [...storage.wallets];
  },

  async addWallet(wallet: Omit<Wallet, 'updatedAt'>): Promise<Wallet> {
    hydrate();
    const updatedAt = new Date().toISOString();
    const item: Wallet = { ...wallet, updatedAt };
    storage.wallets.push(item);
    persist();
    return item;
  },

  async updateWallet(id: string, updates: Partial<Wallet>): Promise<void> {
    hydrate();
    const updatedAt = new Date().toISOString();
    const idx = storage.wallets.findIndex((w) => w.id === id);
    if (idx !== -1) {
      storage.wallets[idx] = { ...storage.wallets[idx], ...updates, updatedAt };
      persist();
    }
  },

  async deleteWallet(id: string): Promise<void> {
    hydrate();
    storage.wallets = storage.wallets.filter((w) => w.id !== id);
    persist();
  },

  async resetAllWalletBalances(): Promise<void> {
    hydrate();
    const updatedAt = new Date().toISOString();
    storage.wallets.forEach((w) => {
      w.balance = 0;
      w.updatedAt = updatedAt;
    });
    persist();
  },

  async getCategories(): Promise<Category[]> {
    hydrate();
    return [...storage.categories];
  },

  async addCategory(cat: Omit<Category, 'updatedAt'>): Promise<Category> {
    hydrate();
    const updatedAt = new Date().toISOString();
    const item: Category = { ...cat, updatedAt };
    storage.categories.push(item);
    persist();
    return item;
  },

  async updateCategoryBudget(categoryId: string, monthlyBudget: number): Promise<void> {
    hydrate();
    const updatedAt = new Date().toISOString();
    const idx = storage.categories.findIndex((c) => c.id === categoryId);
    if (idx !== -1) {
      storage.categories[idx].monthlyBudget = monthlyBudget;
      storage.categories[idx].updatedAt = updatedAt;
      persist();
    }
  },

  async updateCategory(categoryId: string, updates: Partial<Category>): Promise<void> {
    hydrate();
    const updatedAt = new Date().toISOString();
    const idx = storage.categories.findIndex((c) => c.id === categoryId);
    if (idx !== -1) {
      storage.categories[idx] = { ...storage.categories[idx], ...updates, updatedAt };
      persist();
    }
  },

  async deleteCategory(categoryId: string): Promise<void> {
    hydrate();
    storage.categories = storage.categories.filter((c) => c.id !== categoryId);
    persist();
  },

  async getBudgetPlans(): Promise<BudgetPlan[]> {
    hydrate();
    return [...storage.budgetPlans].sort((a, b) => b.startDate.localeCompare(a.startDate));
  },

  async addBudgetPlan(plan: BudgetPlan): Promise<void> {
    hydrate();
    if (plan.isActive) {
      storage.budgetPlans.forEach((p) => {
        p.isActive = false;
      });
    }
    storage.budgetPlans.unshift({ ...plan, allocations: { ...(plan.allocations || {}) } });
    persist();
  },

  async updateBudgetPlan(id: string, updates: Partial<BudgetPlan>): Promise<void> {
    hydrate();
    const idx = storage.budgetPlans.findIndex((p) => p.id === id);
    if (idx === -1) return;
    if (updates.isActive) {
      storage.budgetPlans.forEach((p) => {
        p.isActive = false;
      });
    }
    storage.budgetPlans[idx] = {
      ...storage.budgetPlans[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    persist();
  },

  async deleteBudgetPlan(id: string): Promise<void> {
    hydrate();
    storage.budgetPlans = storage.budgetPlans.filter((p) => p.id !== id);
    persist();
  },

  async getTransactions(limit = 100): Promise<Transaction[]> {
    hydrate();
    return [...storage.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
  },

  async addTransaction(tx: Omit<Transaction, 'createdAt' | 'updatedAt'>): Promise<Transaction> {
    hydrate();
    const now = new Date().toISOString();
    const item: Transaction = { ...tx, createdAt: now, updatedAt: now };
    storage.transactions.unshift(item);

    if (item.type === 'expense') {
      const w = storage.wallets.find((x) => x.id === item.walletId);
      if (w) w.balance -= item.amount;
    } else if (item.type === 'income') {
      const w = storage.wallets.find((x) => x.id === item.walletId);
      if (w) w.balance += item.amount;
    } else if (item.type === 'transfer' && item.toWalletId) {
      const fromW = storage.wallets.find((x) => x.id === item.walletId);
      const toW = storage.wallets.find((x) => x.id === item.toWalletId);
      if (fromW) fromW.balance -= item.amount;
      if (toW) toW.balance += item.amount;
    }
    persist();
    return item;
  },

  async deleteTransaction(id: string): Promise<void> {
    hydrate();
    const idx = storage.transactions.findIndex((t) => t.id === id);
    if (idx !== -1) {
      const item = storage.transactions[idx];
      if (item.type === 'expense') {
        const w = storage.wallets.find((x) => x.id === item.walletId);
        if (w) w.balance += item.amount;
      } else if (item.type === 'income') {
        const w = storage.wallets.find((x) => x.id === item.walletId);
        if (w) w.balance -= item.amount;
      } else if (item.type === 'transfer' && item.toWalletId) {
        const fromW = storage.wallets.find((x) => x.id === item.walletId);
        const toW = storage.wallets.find((x) => x.id === item.toWalletId);
        if (fromW) fromW.balance += item.amount;
        if (toW) toW.balance -= item.amount;
      }
      storage.transactions.splice(idx, 1);
      persist();
    }
  },

  async getSavingGoals(): Promise<any[]> {
    hydrate();
    return [...storage.savingGoals];
  },

  async addSavingGoal(goal: any): Promise<void> {
    hydrate();
    storage.savingGoals.unshift(goal);
    persist();
  },

  async updateSavingGoalProgress(id: string, addedAmount: number): Promise<void> {
    hydrate();
    const now = new Date().toISOString();
    const g = storage.savingGoals.find((x) => x.id === id);
    if (g) {
      g.currentAmount = Math.max(0, g.currentAmount + addedAmount);
      g.updatedAt = now;
      persist();
    }
  },

  async deleteSavingGoal(id: string): Promise<void> {
    hydrate();
    storage.savingGoals = storage.savingGoals.filter((x) => x.id !== id);
    persist();
  },

  async getDebts(): Promise<any[]> {
    hydrate();
    return [...storage.debts];
  },

  async addDebt(debt: any): Promise<void> {
    hydrate();
    storage.debts.unshift(debt);
    persist();
  },

  async settleDebt(id: string): Promise<void> {
    hydrate();
    const now = new Date().toISOString();
    const d = storage.debts.find((x) => x.id === id);
    if (d) {
      d.isSettled = true;
      d.remainingAmount = 0;
      d.updatedAt = now;
      persist();
    }
  },

  async deleteDebt(id: string): Promise<void> {
    hydrate();
    storage.debts = storage.debts.filter((x) => x.id !== id);
    persist();
  },

  async enqueueOutbox(entry: OutboxEntry): Promise<void> {
    hydrate();
    storage.outbox = [...(storage.outbox || []).filter((o) => o.id !== entry.id), entry];
    persist();
  },

  async dequeueOutbox(id: string): Promise<void> {
    hydrate();
    storage.outbox = (storage.outbox || []).filter((o) => o.id !== id);
    persist();
  },

  async listOutbox(): Promise<OutboxEntry[]> {
    hydrate();
    return [...(storage.outbox || [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async applyCloudCollection(
    entity: string,
    items: any[],
    options: { authoritative: boolean }
  ): Promise<void> {
    hydrate();
    const keyMap: { [entity: string]: keyof WebStore } = {
      wallets: 'wallets',
      categories: 'categories',
      transactions: 'transactions',
      budget_plans: 'budgetPlans',
      saving_goals: 'savingGoals',
      debts: 'debts',
    };
    const key = keyMap[entity];
    if (!key) return;
    const list = Array.isArray(items)
      ? items.filter((it) => it && typeof it.id === 'string' && it.id)
      : [];

    const lastOp = new Map<string, string>();
    for (const op of storage.outbox || []) {
      if (op.entity === entity && op.recordId) lastOp.set(op.recordId, op.op);
    }
    const pendingUpserts = new Set<string>();
    const pendingDeletes = new Set<string>();
    lastOp.forEach((op, id) => {
      if (op === 'delete') pendingDeletes.add(id);
      else pendingUpserts.add(id);
    });

    const existing = (storage[key] as any[]) || [];
    const byId = new Map(existing.map((r) => [r.id, r]));
    const cloudIds = new Set(list.map((it) => it.id as string));

    for (const item of list) {
      if (pendingDeletes.has(item.id)) continue;
      const cur = byId.get(item.id);
      const cloudTime = String(item.updatedAt || '');
      const localTime = String(cur?.updatedAt || '');
      if (!cur || cloudTime >= localTime) {
        byId.set(
          item.id,
          entity === 'transactions' ? { ...item, syncedToFirebase: true } : { ...item }
        );
      }
    }

    if (options.authoritative) {
      const previousIds = Array.isArray(storage.cloudIds?.[entity]) ? storage.cloudIds[entity] : [];
      for (const prevId of previousIds) {
        if (cloudIds.has(prevId)) continue;
        if (pendingUpserts.has(prevId)) continue;
        byId.delete(prevId);
      }
      storage.cloudIds = { ...(storage.cloudIds || {}), [entity]: [...cloudIds] };
    }

    (storage[key] as any) = [...byId.values()];
    persist();
  },
};
