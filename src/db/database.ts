import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { BudgetPlan, Category, Transaction, Wallet } from '@/types/money';
import { EXPANDED_DEFAULT_EXPENSES, EXPANDED_DEFAULT_INCOMES } from '@/constants/default-categories';

const DB_NAME = 'amyoney.db';

let databaseScope = 'guest';
const dbInstances = new Map<string, SQLite.SQLiteDatabase>();
const dbPromises = new Map<string, Promise<SQLite.SQLiteDatabase>>();
const initPromises = new Map<string, Promise<void>>();

/** Pisahkan penyimpanan lokal per pengguna agar data antar akun tidak tercampur. */
export function setDatabaseScope(scope: string) {
  databaseScope = scope && scope.trim() ? scope.trim() : 'guest';
}

export function getCurrentDatabaseScope(): string {
  return databaseScope;
}

// Antrean global agar operasi tulis/sinkronisasi tidak saling bertabrakan.
let writeChain: Promise<unknown> = Promise.resolve();
export function withDbLock<T>(task: () => Promise<T>): Promise<T> {
  const run = writeChain.then(task, task);
  writeChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function getScopedDatabaseName(): string {
  if (databaseScope === 'guest') return DB_NAME;
  const safeScope = databaseScope.replace(/[^a-zA-Z0-9_]/g, '_');
  return `amyoney_${safeScope}.db`;
}

// Penyimpanan memori cadangan bila SQLite tidak tersedia
const memoryStorage = {
  wallets: [] as Wallet[],
  categories: [] as Category[],
  transactions: [] as Transaction[],
  budgetPlans: [] as BudgetPlan[],
  savingGoals: [] as any[],
  debts: [] as any[],
};

export async function getDatabase(): Promise<SQLite.SQLiteDatabase | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  const name = getScopedDatabaseName();
  const existing = dbInstances.get(name);
  if (existing) return existing;
  let pending = dbPromises.get(name);
  if (!pending) {
    pending = SQLite.openDatabaseAsync(name).then((instance) => {
      dbInstances.set(name, instance);
      return instance;
    });
    dbPromises.set(name, pending);
  }
  try {
    return await pending;
  } catch (err) {
    dbPromises.delete(name);
    throw err;
  }
}

// Inisialisasi dijalankan sekali per nama database dan ditunggu oleh semua pemanggil.
export async function initDatabase(): Promise<void> {
  const key = getScopedDatabaseName();
  let pending = initPromises.get(key);
  if (!pending) {
    pending = initDatabaseOnce().catch((err) => {
      initPromises.delete(key);
      throw err;
    });
    initPromises.set(key, pending);
  }
  await pending;
}

async function initDatabaseOnce(): Promise<void> {
  const db = await getDatabase();
  if (!db) {
    if (memoryStorage.categories.length === 0) {
      seedDefaultDataInMemory();
    }
    return;
  }

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS wallets (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      color TEXT,
      isDefault INTEGER DEFAULT 0,
      isActive INTEGER DEFAULT 1,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT,
      color TEXT,
      monthlyBudget REAL NOT NULL DEFAULT 0,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      categoryId TEXT,
      walletId TEXT NOT NULL,
      toWalletId TEXT,
      note TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      syncedToFirebase INTEGER DEFAULT 0,
      FOREIGN KEY (walletId) REFERENCES wallets (id),
      FOREIGN KEY (categoryId) REFERENCES categories (id)
    );

    CREATE TABLE IF NOT EXISTS saving_goals (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      targetAmount REAL NOT NULL,
      currentAmount REAL NOT NULL DEFAULT 0,
      targetDate TEXT,
      color TEXT,
      icon TEXT,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS debts (
      id TEXT PRIMARY KEY NOT NULL,
      personName TEXT NOT NULL,
      amount REAL NOT NULL,
      remainingAmount REAL NOT NULL,
      type TEXT NOT NULL,
      dueDate TEXT,
      note TEXT,
      isSettled INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budget_plans (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      periodType TEXT NOT NULL,
      totalBudget REAL NOT NULL,
      startDate TEXT NOT NULL,
      endDate TEXT NOT NULL,
      durationDays INTEGER NOT NULL,
      isActive INTEGER DEFAULT 1,
      archived INTEGER DEFAULT 0,
      allocationsJson TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      entity TEXT NOT NULL,
      op TEXT NOT NULL,
      recordId TEXT NOT NULL,
      payload TEXT,
      createdAt TEXT NOT NULL
    );
  `);

  // Migrasi untuk database yang sudah ada sebelum kolom baru ditambahkan
  try {
    await db.execAsync('ALTER TABLE budget_plans ADD COLUMN description TEXT;');
  } catch {}
  try {
    await db.execAsync('ALTER TABLE budget_plans ADD COLUMN archived INTEGER DEFAULT 0;');
  } catch {}
  try {
    await db.execAsync('ALTER TABLE wallets ADD COLUMN isActive INTEGER DEFAULT 1;');
  } catch {}

  // Hanya bersihkan dompet contoh bawaan lama yang benar-benar tidak dipakai:
  // saldo 0 dan tidak punya transaksi. Dompet dengan saldo atau transaksi nyata tetap aman.
  await db.runAsync(
    `DELETE FROM wallets
     WHERE id IN ('w_cash', 'w_bank', 'w_ewallet')
       AND balance = 0
       AND id NOT IN (SELECT walletId FROM transactions)
       AND id NOT IN (SELECT toWalletId FROM transactions WHERE toWalletId IS NOT NULL);`
  );

  // Data awal hanya kategori default dengan pagu 0. Tidak ada dompet, transaksi,
  // tabungan, hutang, atau anggaran contoh yang dibuat otomatis.
  const categoryCheck = await db.getFirstAsync<{ count: number }>('SELECT count(*) as count FROM categories;');
  if (!categoryCheck || categoryCheck.count === 0) {
    await seedDefaultCategories(db);
  }

  // Saat pertama kali akun memakai database terpisah, salin tabungan & hutang lokal
  // dari database lama SEKALI agar data nyata pengguna tidak hilang setelah pembaruan
  // dan tidak tersalin ke akun lain di perangkat yang sama.
  if (databaseScope !== 'guest') {
    try {
      if (getScopedDatabaseName() !== DB_NAME) {
        let legacy = dbInstances.get(DB_NAME);
        let closeLegacy = false;
        if (!legacy) {
          legacy = await SQLite.openDatabaseAsync(DB_NAME);
          closeLegacy = true;
        }
        await legacy.execAsync(
          'CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);'
        );
        const claimed = await legacy.getFirstAsync<{ value: string }>(
          "SELECT value FROM app_meta WHERE key = 'legacy_local_claimed';"
        );
        if (!claimed) {
          const legacyGoals = await legacy.getAllAsync<any>('SELECT * FROM saving_goals;').catch(() => []);
          const legacyDebts = await legacy.getAllAsync<any>('SELECT * FROM debts;').catch(() => []);
          if (legacyGoals.length > 0 || legacyDebts.length > 0) {
            await db.withTransactionAsync(async () => {
              for (const g of legacyGoals) {
                await db.runAsync(
                  `INSERT OR IGNORE INTO saving_goals (id, name, targetAmount, currentAmount, targetDate, color, icon, updatedAt)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
                  [g.id, g.name, g.targetAmount, g.currentAmount || 0, g.targetDate || null, g.color || '#10B981', g.icon || 'star', g.updatedAt]
                );
              }
              for (const d of legacyDebts) {
                await db.runAsync(
                  `INSERT OR IGNORE INTO debts (id, personName, amount, remainingAmount, type, dueDate, note, isSettled, createdAt, updatedAt)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
                  [d.id, d.personName, d.amount, d.remainingAmount, d.type, d.dueDate || null, d.note || null, d.isSettled ? 1 : 0, d.createdAt, d.updatedAt]
                );
              }
            });
          }
          await legacy.runAsync(
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('legacy_local_claimed', ?);",
            [databaseScope]
          );
        }
        if (closeLegacy) {
          await legacy.closeAsync().catch(() => {});
        }
      }
    } catch {
      // Lewati migrasi bila database lama belum ada atau rusak.
    }
  }
}

function seedDefaultDataInMemory() {
  const now = new Date().toISOString();
  memoryStorage.wallets = [];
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
  memoryStorage.categories = cats;
  memoryStorage.transactions = [];
  memoryStorage.savingGoals = [];
  memoryStorage.debts = [];
}

async function seedDefaultCategories(db: SQLite.SQLiteDatabase) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < EXPANDED_DEFAULT_EXPENSES.length; i++) {
      const def = EXPANDED_DEFAULT_EXPENSES[i];
      await db.runAsync(
        'INSERT INTO categories (id, name, type, icon, color, monthlyBudget, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [`c_exp_${i + 1}`, def.name, 'expense', def.icon, def.color, 0, now]
      );
    }

    for (let i = 0; i < EXPANDED_DEFAULT_INCOMES.length; i++) {
      const def = EXPANDED_DEFAULT_INCOMES[i];
      await db.runAsync(
        'INSERT INTO categories (id, name, type, icon, color, monthlyBudget, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [`c_inc_${i + 1}`, def.name, 'income', def.icon, def.color, 0, now]
      );
    }
  });
}

export type SyncEntity =
  | 'wallets'
  | 'categories'
  | 'transactions'
  | 'budget_plans'
  | 'saving_goals'
  | 'debts';

export interface OutboxEntry {
  id: string;
  entity: SyncEntity;
  op: 'upsert' | 'delete';
  recordId: string;
  payload: string;
  createdAt: string;
}

interface EntityConfig {
  table: string;
  columns: string[];
  upsertSql: string;
  toValues: (item: any) => any[];
}

function buildUpsertSql(table: string, columns: string[]): string {
  const insertCols = columns.join(', ');
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns
    .filter((c) => c !== 'id' && c !== 'createdAt')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  return `INSERT INTO ${table} (${insertCols}) VALUES (${placeholders})
    ON CONFLICT(id) DO UPDATE SET ${updates}
    WHERE excluded.updatedAt >= ${table}.updatedAt;`;
}

function nowIso() {
  return new Date().toISOString();
}

const CLOUD_ENTITIES: Record<SyncEntity, EntityConfig> = {
  wallets: {
    table: 'wallets',
    columns: ['id', 'name', 'type', 'balance', 'color', 'isDefault', 'isActive', 'updatedAt'],
    upsertSql: buildUpsertSql('wallets', ['id', 'name', 'type', 'balance', 'color', 'isDefault', 'isActive', 'updatedAt']),
    toValues: (w) => [
      w.id,
      w.name ?? '',
      w.type ?? 'other',
      Number(w.balance) || 0,
      w.color ?? null,
      w.isDefault ? 1 : 0,
      w.isActive === false ? 0 : 1,
      w.updatedAt || nowIso(),
    ],
  },
  categories: {
    table: 'categories',
    columns: ['id', 'name', 'type', 'icon', 'color', 'monthlyBudget', 'updatedAt'],
    upsertSql: buildUpsertSql('categories', ['id', 'name', 'type', 'icon', 'color', 'monthlyBudget', 'updatedAt']),
    toValues: (c) => [
      c.id,
      c.name ?? '',
      c.type ?? 'expense',
      c.icon ?? null,
      c.color ?? null,
      Number(c.monthlyBudget) || 0,
      c.updatedAt || nowIso(),
    ],
  },
  transactions: {
    table: 'transactions',
    columns: [
      'id', 'amount', 'type', 'date', 'categoryId', 'walletId', 'toWalletId',
      'note', 'createdAt', 'updatedAt', 'syncedToFirebase',
    ],
    upsertSql: buildUpsertSql('transactions', [
      'id', 'amount', 'type', 'date', 'categoryId', 'walletId', 'toWalletId',
      'note', 'createdAt', 'updatedAt', 'syncedToFirebase',
    ]),
    toValues: (t) => [
      t.id,
      Number(t.amount) || 0,
      t.type ?? 'expense',
      t.date ?? '',
      t.categoryId ?? null,
      t.walletId ?? '',
      t.toWalletId ?? null,
      t.note ?? null,
      t.createdAt || t.updatedAt || nowIso(),
      t.updatedAt || nowIso(),
      1,
    ],
  },
  saving_goals: {
    table: 'saving_goals',
    columns: ['id', 'name', 'targetAmount', 'currentAmount', 'targetDate', 'color', 'icon', 'updatedAt'],
    upsertSql: buildUpsertSql('saving_goals', ['id', 'name', 'targetAmount', 'currentAmount', 'targetDate', 'color', 'icon', 'updatedAt']),
    toValues: (g) => [
      g.id,
      g.name ?? '',
      Number(g.targetAmount) || 0,
      Number(g.currentAmount) || 0,
      g.targetDate ?? null,
      g.color ?? null,
      g.icon ?? null,
      g.updatedAt || nowIso(),
    ],
  },
  debts: {
    table: 'debts',
    columns: ['id', 'personName', 'amount', 'remainingAmount', 'type', 'dueDate', 'note', 'isSettled', 'createdAt', 'updatedAt'],
    upsertSql: buildUpsertSql('debts', ['id', 'personName', 'amount', 'remainingAmount', 'type', 'dueDate', 'note', 'isSettled', 'createdAt', 'updatedAt']),
    toValues: (d) => [
      d.id,
      d.personName ?? '',
      Number(d.amount) || 0,
      Number(d.remainingAmount) || 0,
      d.type ?? 'debt',
      d.dueDate ?? null,
      d.note ?? null,
      d.isSettled ? 1 : 0,
      d.createdAt || d.updatedAt || nowIso(),
      d.updatedAt || nowIso(),
    ],
  },
  budget_plans: {
    table: 'budget_plans',
    columns: [
      'id', 'name', 'description', 'periodType', 'totalBudget', 'startDate', 'endDate',
      'durationDays', 'isActive', 'archived', 'allocationsJson', 'createdAt', 'updatedAt',
    ],
    upsertSql: buildUpsertSql('budget_plans', [
      'id', 'name', 'description', 'periodType', 'totalBudget', 'startDate', 'endDate',
      'durationDays', 'isActive', 'archived', 'allocationsJson', 'createdAt', 'updatedAt',
    ]),
    toValues: (p) => [
      p.id,
      p.name ?? '',
      p.description ?? null,
      p.periodType ?? 'monthly',
      Number(p.totalBudget) || 0,
      p.startDate ?? '',
      p.endDate ?? '',
      Number(p.durationDays) || 1,
      p.isActive ? 1 : 0,
      p.archived ? 1 : 0,
      JSON.stringify(p.allocations || {}),
      p.createdAt || p.updatedAt || nowIso(),
      p.updatedAt || nowIso(),
    ],
  },
};

const MEMORY_KEYS: Record<SyncEntity, keyof typeof memoryStorage> = {
  wallets: 'wallets',
  categories: 'categories',
  transactions: 'transactions',
  budget_plans: 'budgetPlans',
  saving_goals: 'savingGoals',
  debts: 'debts',
};

const memoryOutbox = new Map<string, OutboxEntry>();

function computePending(ops: { op: string; recordId: string }[]) {
  const lastOp = new Map<string, string>();
  for (const op of ops) {
    if (op.recordId) lastOp.set(op.recordId, op.op);
  }
  const upserts = new Set<string>();
  const deletes = new Set<string>();
  lastOp.forEach((op, id) => {
    if (op === 'delete') deletes.add(id);
    else upserts.add(id);
  });
  return { upserts, deletes };
}

// Repository Operasi
const repository = {
  // Wallets
  async getWallets(): Promise<Wallet[]> {
    const db = await getDatabase();
    if (!db) return [...memoryStorage.wallets];
    const rows = await db.getAllAsync<any>('SELECT * FROM wallets ORDER BY isDefault DESC, name ASC;');
    return rows.map((r) => ({
      ...r,
      isDefault: Boolean(r.isDefault),
      isActive: r.isActive !== undefined ? Boolean(r.isActive) : true,
    }));
  },

  async addWallet(wallet: Omit<Wallet, 'updatedAt'>): Promise<Wallet> {
    const updatedAt = (wallet as any).updatedAt || new Date().toISOString();
    const item: Wallet = { ...wallet, updatedAt };
    const db = await getDatabase();
    if (!db) {
      memoryStorage.wallets.push(item);
      return item;
    }
    await db.runAsync(
      'INSERT INTO wallets (id, name, type, balance, color, isDefault, isActive, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        item.id,
        item.name,
        item.type,
        item.balance,
        item.color || null,
        item.isDefault ? 1 : 0,
        item.isActive === false ? 0 : 1,
        item.updatedAt,
      ]
    );
    return item;
  },

  async updateWallet(id: string, updates: Partial<Wallet>): Promise<void> {
    const updatedAt = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const idx = memoryStorage.wallets.findIndex((w) => w.id === id);
      if (idx !== -1) {
        memoryStorage.wallets[idx] = { ...memoryStorage.wallets[idx], ...updates, updatedAt };
      }
      return;
    }
    const current = await db.getFirstAsync<any>('SELECT * FROM wallets WHERE id = ?', [id]);
    if (!current) return;
    const merged = { ...current, ...updates, updatedAt };
    const isActive = updates.isActive !== undefined ? (updates.isActive ? 1 : 0) : (current.isActive ?? 1);
    await db.runAsync(
      'UPDATE wallets SET name = ?, type = ?, balance = ?, color = ?, isDefault = ?, isActive = ?, updatedAt = ? WHERE id = ?',
      [merged.name, merged.type, merged.balance, merged.color, merged.isDefault ? 1 : 0, isActive, merged.updatedAt, id]
    );
  },

  async deleteWallet(id: string): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.wallets = memoryStorage.wallets.filter((w) => w.id !== id);
      return;
    }
    await db.runAsync('DELETE FROM wallets WHERE id = ?;', [id]);
  },

  async resetAllWalletBalances(): Promise<void> {
    const updatedAt = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      memoryStorage.wallets.forEach((w) => {
        w.balance = 0;
        w.updatedAt = updatedAt;
      });
      return;
    }
    await db.runAsync('UPDATE wallets SET balance = 0, updatedAt = ?;', [updatedAt]);
  },

  // Categories & Budgets
  async getCategories(): Promise<Category[]> {
    const db = await getDatabase();
    if (!db) return [...memoryStorage.categories];
    return await db.getAllAsync<Category>('SELECT * FROM categories ORDER BY name ASC;');
  },

  async addCategory(cat: Omit<Category, 'updatedAt'>): Promise<Category> {
    const updatedAt = (cat as any).updatedAt || new Date().toISOString();
    const item: Category = { ...cat, updatedAt };
    const db = await getDatabase();
    if (!db) {
      memoryStorage.categories.push(item);
      return item;
    }
    await db.runAsync(
      'INSERT INTO categories (id, name, type, icon, color, monthlyBudget, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [item.id, item.name, item.type, item.icon || null, item.color || null, item.monthlyBudget, item.updatedAt]
    );
    return item;
  },

  async updateCategoryBudget(categoryId: string, monthlyBudget: number): Promise<void> {
    const updatedAt = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const idx = memoryStorage.categories.findIndex((c) => c.id === categoryId);
      if (idx !== -1) {
        memoryStorage.categories[idx].monthlyBudget = monthlyBudget;
        memoryStorage.categories[idx].updatedAt = updatedAt;
      }
      return;
    }
    await db.runAsync('UPDATE categories SET monthlyBudget = ?, updatedAt = ? WHERE id = ?', [
      monthlyBudget,
      updatedAt,
      categoryId,
    ]);
  },

  async updateCategory(categoryId: string, updates: Partial<Category>): Promise<void> {
    const updatedAt = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const idx = memoryStorage.categories.findIndex((c) => c.id === categoryId);
      if (idx !== -1) {
        memoryStorage.categories[idx] = { ...memoryStorage.categories[idx], ...updates, updatedAt };
      }
      return;
    }
    const current = await db.getFirstAsync<any>('SELECT * FROM categories WHERE id = ?', [categoryId]);
    if (!current) return;
    const merged = { ...current, ...updates, updatedAt };
    await db.runAsync(
      'UPDATE categories SET name = ?, type = ?, icon = ?, color = ?, monthlyBudget = ?, updatedAt = ? WHERE id = ?',
      [merged.name, merged.type, merged.icon, merged.color, merged.monthlyBudget, merged.updatedAt, categoryId]
    );
  },

  async deleteCategory(categoryId: string): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.categories = memoryStorage.categories.filter((c) => c.id !== categoryId);
      return;
    }
    await db.runAsync('DELETE FROM categories WHERE id = ?;', [categoryId]);
  },

  // Transactions
  async getTransactions(limit = 100): Promise<Transaction[]> {
    const db = await getDatabase();
    if (!db) {
      return [...memoryStorage.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
    }
    const rows = await db.getAllAsync<any>(
      'SELECT * FROM transactions ORDER BY date DESC, createdAt DESC LIMIT ?;',
      [limit]
    );
    return rows.map((r) => ({ ...r, syncedToFirebase: Boolean(r.syncedToFirebase) }));
  },

  async addTransaction(tx: Omit<Transaction, 'createdAt' | 'updatedAt'>): Promise<Transaction> {
    const now = new Date().toISOString();
    const createdAt = (tx as any).createdAt || now;
    const updatedAt = (tx as any).updatedAt || now;
    const item: Transaction = { ...tx, createdAt, updatedAt };
    const db = await getDatabase();

    if (!db) {
      memoryStorage.transactions.unshift(item);
      // Update saldo dompet in-memory
      if (item.type === 'expense') {
        const w = memoryStorage.wallets.find((x) => x.id === item.walletId);
        if (w) w.balance -= item.amount;
      } else if (item.type === 'income') {
        const w = memoryStorage.wallets.find((x) => x.id === item.walletId);
        if (w) w.balance += item.amount;
      } else if (item.type === 'transfer' && item.toWalletId) {
        const fromW = memoryStorage.wallets.find((x) => x.id === item.walletId);
        const toW = memoryStorage.wallets.find((x) => x.id === item.toWalletId);
        if (fromW) fromW.balance -= item.amount;
        if (toW) toW.balance += item.amount;
      }
      return item;
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO transactions (id, amount, type, date, categoryId, walletId, toWalletId, note, createdAt, updatedAt, syncedToFirebase)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          item.id,
          item.amount,
          item.type,
          item.date,
          item.categoryId || null,
          item.walletId,
          item.toWalletId || null,
          item.note || null,
          item.createdAt,
          item.updatedAt,
          item.syncedToFirebase ? 1 : 0,
        ]
      );

      // Mutasi saldo
      if (item.type === 'expense') {
        await db.runAsync('UPDATE wallets SET balance = balance - ?, updatedAt = ? WHERE id = ?;', [
          item.amount,
          now,
          item.walletId,
        ]);
      } else if (item.type === 'income') {
        await db.runAsync('UPDATE wallets SET balance = balance + ?, updatedAt = ? WHERE id = ?;', [
          item.amount,
          now,
          item.walletId,
        ]);
      } else if (item.type === 'transfer' && item.toWalletId) {
        await db.runAsync('UPDATE wallets SET balance = balance - ?, updatedAt = ? WHERE id = ?;', [
          item.amount,
          now,
          item.walletId,
        ]);
        await db.runAsync('UPDATE wallets SET balance = balance + ?, updatedAt = ? WHERE id = ?;', [
          item.amount,
          now,
          item.toWalletId,
        ]);
      }
    });

    return item;
  },

  async deleteTransaction(id: string): Promise<void> {
    const now = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const idx = memoryStorage.transactions.findIndex((t) => t.id === id);
      if (idx !== -1) {
        const item = memoryStorage.transactions[idx];
        // Balikkan saldo
        if (item.type === 'expense') {
          const w = memoryStorage.wallets.find((x) => x.id === item.walletId);
          if (w) w.balance += item.amount;
        } else if (item.type === 'income') {
          const w = memoryStorage.wallets.find((x) => x.id === item.walletId);
          if (w) w.balance -= item.amount;
        } else if (item.type === 'transfer' && item.toWalletId) {
          const fromW = memoryStorage.wallets.find((x) => x.id === item.walletId);
          const toW = memoryStorage.wallets.find((x) => x.id === item.toWalletId);
          if (fromW) fromW.balance += item.amount;
          if (toW) toW.balance -= item.amount;
        }
        memoryStorage.transactions.splice(idx, 1);
      }
      return;
    }

    const tx = await db.getFirstAsync<any>('SELECT * FROM transactions WHERE id = ?', [id]);
    if (!tx) return;

    await db.withTransactionAsync(async () => {
      // Revert saldo dompet
      if (tx.type === 'expense') {
        await db.runAsync('UPDATE wallets SET balance = balance + ?, updatedAt = ? WHERE id = ?;', [
          tx.amount,
          now,
          tx.walletId,
        ]);
      } else if (tx.type === 'income') {
        await db.runAsync('UPDATE wallets SET balance = balance - ?, updatedAt = ? WHERE id = ?;', [
          tx.amount,
          now,
          tx.walletId,
        ]);
      } else if (tx.type === 'transfer' && tx.toWalletId) {
        await db.runAsync('UPDATE wallets SET balance = balance + ?, updatedAt = ? WHERE id = ?;', [
          tx.amount,
          now,
          tx.walletId,
        ]);
        await db.runAsync('UPDATE wallets SET balance = balance - ?, updatedAt = ? WHERE id = ?;', [
          tx.amount,
          now,
          tx.toWalletId,
        ]);
      }

      await db.runAsync('DELETE FROM transactions WHERE id = ?;', [id]);
    });
  },

  async getSavingGoals(): Promise<any[]> {
    const db = await getDatabase();
    if (!db) return memoryStorage.savingGoals;
    return await db.getAllAsync<any>('SELECT * FROM saving_goals ORDER BY updatedAt DESC;');
  },

  async addSavingGoal(goal: any): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.savingGoals.unshift(goal);
      return;
    }
    await db.runAsync(
      `INSERT INTO saving_goals (id, name, targetAmount, currentAmount, targetDate, color, icon, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [goal.id, goal.name, goal.targetAmount, goal.currentAmount || 0, goal.targetDate || null, goal.color || '#10B981', goal.icon || 'star', goal.updatedAt]
    );
  },

  async updateSavingGoalProgress(id: string, addedAmount: number): Promise<void> {
    const now = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const g = memoryStorage.savingGoals.find((x) => x.id === id);
      if (g) {
        g.currentAmount = Math.max(0, g.currentAmount + addedAmount);
        g.updatedAt = now;
      }
      return;
    }
    await db.runAsync('UPDATE saving_goals SET currentAmount = MAX(0, currentAmount + ?), updatedAt = ? WHERE id = ?;', [
      addedAmount,
      now,
      id,
    ]);
  },

  async deleteSavingGoal(id: string): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.savingGoals = memoryStorage.savingGoals.filter((x) => x.id !== id);
      return;
    }
    await db.runAsync('DELETE FROM saving_goals WHERE id = ?;', [id]);
  },

  async getDebts(): Promise<any[]> {
    const db = await getDatabase();
    if (!db) return memoryStorage.debts;
    const rows = await db.getAllAsync<any>('SELECT * FROM debts ORDER BY isSettled ASC, dueDate ASC;');
    return rows.map((r) => ({ ...r, isSettled: Boolean(r.isSettled) }));
  },

  async addDebt(debt: any): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.debts.unshift(debt);
      return;
    }
    await db.runAsync(
      `INSERT INTO debts (id, personName, amount, remainingAmount, type, dueDate, note, isSettled, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        debt.id,
        debt.personName,
        debt.amount,
        debt.remainingAmount,
        debt.type,
        debt.dueDate || null,
        debt.note || null,
        debt.isSettled ? 1 : 0,
        debt.createdAt,
        debt.updatedAt,
      ]
    );
  },

  async settleDebt(id: string): Promise<void> {
    const now = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const d = memoryStorage.debts.find((x) => x.id === id);
      if (d) {
        d.isSettled = true;
        d.remainingAmount = 0;
        d.updatedAt = now;
      }
      return;
    }
    await db.runAsync('UPDATE debts SET isSettled = 1, remainingAmount = 0, updatedAt = ? WHERE id = ?;', [now, id]);
  },

  async deleteDebt(id: string): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.debts = memoryStorage.debts.filter((x) => x.id !== id);
      return;
    }
    await db.runAsync('DELETE FROM debts WHERE id = ?;', [id]);
  },

  // Budget Plans (Pagu Anggaran Fleksibel Per Periode)
  async getBudgetPlans(): Promise<BudgetPlan[]> {
    const db = await getDatabase();
    if (!db) return [...memoryStorage.budgetPlans];
    const rows = await db.getAllAsync<any>('SELECT * FROM budget_plans ORDER BY startDate DESC, createdAt DESC;');
    return rows.map((r) => {
      let allocations: { [catId: string]: number } = {};
      try {
        if (r.allocationsJson) allocations = JSON.parse(r.allocationsJson);
      } catch {}
      return {
        id: r.id,
        name: r.name,
        description: r.description || undefined,
        periodType: r.periodType as any,
        totalBudget: r.totalBudget,
        startDate: r.startDate,
        endDate: r.endDate,
        durationDays: r.durationDays,
        isActive: Boolean(r.isActive),
        archived: Boolean(r.archived),
        allocations,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    });
  },

  async addBudgetPlan(plan: BudgetPlan): Promise<void> {
    const db = await getDatabase();
    const allocationsJson = JSON.stringify(plan.allocations || {});
    if (!db) {
      // Jika dijadikan aktif, nonaktifkan yang lain
      if (plan.isActive) {
        memoryStorage.budgetPlans.forEach((p) => { p.isActive = false; });
      }
      memoryStorage.budgetPlans.unshift(plan);
      return;
    }
    await db.withTransactionAsync(async () => {
      if (plan.isActive) {
        await db.runAsync('UPDATE budget_plans SET isActive = 0;');
      }
      await db.runAsync(
        `INSERT INTO budget_plans (id, name, description, periodType, totalBudget, startDate, endDate, durationDays, isActive, archived, allocationsJson, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          plan.id,
          plan.name,
          plan.description || null,
          plan.periodType,
          plan.totalBudget,
          plan.startDate,
          plan.endDate,
          plan.durationDays,
          plan.isActive ? 1 : 0,
          plan.archived ? 1 : 0,
          allocationsJson,
          plan.createdAt,
          plan.updatedAt,
        ]
      );
    });
  },

  async updateBudgetPlan(id: string, updates: Partial<BudgetPlan>): Promise<void> {
    const now = new Date().toISOString();
    const db = await getDatabase();
    if (!db) {
      const idx = memoryStorage.budgetPlans.findIndex((p) => p.id === id);
      if (idx !== -1) {
        if (updates.isActive) {
          memoryStorage.budgetPlans.forEach((p) => { p.isActive = false; });
        }
        memoryStorage.budgetPlans[idx] = { ...memoryStorage.budgetPlans[idx], ...updates, updatedAt: now };
      }
      return;
    }

    await db.withTransactionAsync(async () => {
      const current = await db.getFirstAsync<any>('SELECT * FROM budget_plans WHERE id = ?;', [id]);
      if (!current) return;

      let currentAlloc = {};
      try {
        if (current.allocationsJson) currentAlloc = JSON.parse(current.allocationsJson);
      } catch {}

      const merged = {
        name: updates.name ?? current.name,
        description: updates.description !== undefined ? (updates.description || null) : (current.description ?? null),
        periodType: updates.periodType ?? current.periodType,
        totalBudget: updates.totalBudget ?? current.totalBudget,
        startDate: updates.startDate ?? current.startDate,
        endDate: updates.endDate ?? current.endDate,
        durationDays: updates.durationDays ?? current.durationDays,
        isActive: updates.isActive !== undefined ? (updates.isActive ? 1 : 0) : current.isActive,
        archived: updates.archived !== undefined ? (updates.archived ? 1 : 0) : (current.archived ? 1 : 0),
        allocationsJson: updates.allocations !== undefined ? JSON.stringify(updates.allocations) : JSON.stringify(currentAlloc),
        updatedAt: now,
      };

      if (updates.isActive) {
        await db.runAsync('UPDATE budget_plans SET isActive = 0 WHERE id != ?;', [id]);
      }
      await db.runAsync(
        `UPDATE budget_plans SET name = ?, description = ?, periodType = ?, totalBudget = ?, startDate = ?, endDate = ?, durationDays = ?, isActive = ?, archived = ?, allocationsJson = ?, updatedAt = ? WHERE id = ?;`,
        [
          merged.name,
          merged.description,
          merged.periodType,
          merged.totalBudget,
          merged.startDate,
          merged.endDate,
          merged.durationDays,
          merged.isActive,
          merged.archived,
          merged.allocationsJson,
          merged.updatedAt,
          id,
        ]
      );
    });
  },

  async deleteBudgetPlan(id: string): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryStorage.budgetPlans = memoryStorage.budgetPlans.filter((p) => p.id !== id);
      return;
    }
    await db.runAsync('DELETE FROM budget_plans WHERE id = ?;', [id]);
  },

  // Outbox sinkronisasi: perubahan lokal yang belum terkonfirmasi ke Firebase.
  async enqueueOutbox(entry: OutboxEntry): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryOutbox.set(entry.id, entry);
      return;
    }
    await db.runAsync(
      `INSERT OR REPLACE INTO sync_outbox (id, entity, op, recordId, payload, createdAt)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [entry.id, entry.entity, entry.op, entry.recordId, entry.payload, entry.createdAt]
    );
  },

  async dequeueOutbox(id: string): Promise<void> {
    const db = await getDatabase();
    if (!db) {
      memoryOutbox.delete(id);
      return;
    }
    await db.runAsync('DELETE FROM sync_outbox WHERE id = ?;', [id]);
  },

  async listOutbox(): Promise<OutboxEntry[]> {
    const db = await getDatabase();
    if (!db) {
      return [...memoryOutbox.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    return await db.getAllAsync<OutboxEntry>('SELECT * FROM sync_outbox ORDER BY createdAt ASC;');
  },

  /**
   * Salin data cloud (Firebase) ke SQLite lokal.
   * - UPSERT berdasarkan ID unik, hanya menimpa baris lokal bila updatedAt cloud lebih baru.
   * - Baris lokal yang masih menunggu sinkronisasi (outbox) tidak dihapus.
   * - Baris yang dihapus hanya yang sebelumnya diketahui dari cloud dan tidak lagi ada di cloud.
   */
  async applyCloudCollection(entity: SyncEntity, items: any[], options: { authoritative: boolean }): Promise<void> {
    const config = CLOUD_ENTITIES[entity];
    if (!config) return;
    const list = Array.isArray(items)
      ? items.filter((it) => it && typeof it.id === 'string' && it.id)
      : [];
    const db = await getDatabase();

    if (!db) {
      const key = MEMORY_KEYS[entity];
      const existing = memoryStorage[key] as any[];
      const ops = [...memoryOutbox.values()].filter((o) => o.entity === entity);
      const pending = computePending(ops);
      const byId = new Map(existing.map((r) => [r.id, r]));
      for (const item of list) {
        if (pending.deletes.has(item.id)) continue;
        const cur = byId.get(item.id);
        const cloudTime = String(item.updatedAt || '');
        const localTime = String(cur?.updatedAt || '');
        if (!cur || cloudTime >= localTime) {
          byId.set(item.id, { ...item, syncedToFirebase: entity === 'transactions' ? true : item.syncedToFirebase });
        }
      }
      memoryStorage[key] = [...byId.values()] as any;
      return;
    }

    await db.withTransactionAsync(async () => {
      const ops = await db.getAllAsync<{ op: string; recordId: string }>(
        'SELECT op, recordId FROM sync_outbox WHERE entity = ? ORDER BY createdAt ASC;',
        [entity]
      );
      const pending = computePending(ops);
      const cloudIds = new Set(list.map((it) => it.id as string));

      for (const item of list) {
        if (pending.deletes.has(item.id)) continue;
        await db.runAsync(config.upsertSql, config.toValues(item));
      }

      if (options.authoritative) {
        const metaKey = `cloud_ids_${entity}`;
        const meta = await db.getFirstAsync<{ value: string }>(
          'SELECT value FROM app_meta WHERE key = ?;',
          [metaKey]
        );
        let previousIds: string[] = [];
        try {
          previousIds = meta?.value ? JSON.parse(meta.value) : [];
        } catch {
          previousIds = [];
        }
        for (const prevId of previousIds) {
          if (cloudIds.has(prevId)) continue;
          if (pending.upserts.has(prevId)) continue;
          await db.runAsync(`DELETE FROM ${config.table} WHERE id = ?;`, [prevId]);
        }
        await db.runAsync(
          'INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?);',
          [metaKey, JSON.stringify([...cloudIds])]
        );
      }
    });
  },
};

// Semua pemanggilan repository dijalankan berurutan agar tidak bertabrakan
export const dbRepository = new Proxy(repository, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver);
    if (typeof value !== 'function') return value;
    return (...args: any[]) =>
      withDbLock(() => Promise.resolve((value as (...a: any[]) => any).apply(target, args)));
  },
});
