import { getApps } from 'firebase/app';
import { auth } from './firebase';
import { firestoreService } from './firestore-service';
import {
  dbRepository,
  getCurrentDatabaseScope,
  OutboxEntry,
  SyncEntity,
} from '@/db/database';

export interface FlushResult {
  synced: number;
  failed: number;
}

const isFirebaseConfigured = true;

function getUid(userId?: string): string | null {
  return userId || auth.currentUser?.uid || null;
}

async function pushLocalWallets(uid: string, walletIds: (string | undefined | null)[]) {
  const ids = [...new Set(walletIds.filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return;
  const wallets = await dbRepository.getWallets();
  for (const id of ids) {
    const wallet = wallets.find((w) => w.id === id);
    if (wallet) {
      await firestoreService.setWallet(uid, wallet);
    }
  }
}

/**
 * Kirim satu operasi outbox ke Firestore secara idempoten.
 * Aman diulang bila koneksi terputus di tengah jalan.
 */
async function replayOutboxOp(uid: string, op: OutboxEntry) {
  let record: any = null;
  let extra: any = {};
  try {
    const parsed = JSON.parse(op.payload || '{}');
    record = parsed.record ?? null;
    extra = parsed.extra ?? {};
  } catch {
    record = null;
  }

  switch (op.entity) {
    case 'wallets':
      if (op.op === 'delete') await firestoreService.deleteWallet(uid, op.recordId);
      else if (record) await firestoreService.setWallet(uid, record);
      break;
    case 'categories':
      if (op.op === 'delete') await firestoreService.deleteCategory(uid, op.recordId);
      else if (record) await firestoreService.addCategory(uid, record);
      break;
    case 'transactions':
      if (op.op === 'delete') {
        await firestoreService.deleteTransactionDoc(uid, op.recordId);
        if (record) await pushLocalWallets(uid, [record.walletId, record.toWalletId]);
      } else if (record) {
        await firestoreService.setTransactionDoc(uid, record);
        await pushLocalWallets(uid, [record.walletId, record.toWalletId]);
      }
      break;
    case 'budget_plans':
      if (op.op === 'delete') await firestoreService.deleteBudgetPlan(uid, op.recordId);
      else if (record) {
        await firestoreService.setBudgetPlan(uid, record, extra.deactivateIds || []);
      }
      break;
    case 'saving_goals':
      if (op.op === 'delete') await firestoreService.deleteSavingGoal(uid, op.recordId);
      else if (record) await firestoreService.setSavingGoal(uid, record);
      break;
    case 'debts':
      if (op.op === 'delete') await firestoreService.deleteDebt(uid, op.recordId);
      else if (record) await firestoreService.setDebt(uid, record);
      break;
  }
}

const flushPromises = new Map<string, Promise<FlushResult>>();

/**
 * Lanjutkan operasi lokal yang belum terkonfirmasi ke Firebase.
 * Berhenti di operasi pertama yang gagal agar urutan perubahan tetap terjaga.
 * `expectedScope` mencegah antrean diproses bila akun aktif sudah berganti.
 */
export function flushOutbox(userId?: string, expectedScope?: string): Promise<FlushResult> {
  const uid = getUid(userId) || '';
  const key = `${uid}::${expectedScope || getCurrentDatabaseScope()}`;
  const existing = flushPromises.get(key);
  if (existing) return existing;
  const task = doFlushOutbox(userId, expectedScope).finally(() => {
    if (flushPromises.get(key) === task) flushPromises.delete(key);
  });
  flushPromises.set(key, task);
  return task;
}

async function doFlushOutbox(userId?: string, expectedScope?: string): Promise<FlushResult> {
  const result: FlushResult = { synced: 0, failed: 0 };
  const uid = getUid(userId);
  if (!uid) return result;
  if (expectedScope && getCurrentDatabaseScope() !== expectedScope) return result;

  // Ulangi pembacaan outbox sampai kosong agar operasi baru yang masuk saat proses
  // berjalan ikut terkirim. Berhenti bila tidak ada kemajuan (offline / gagal).
  while (true) {
    if (expectedScope && getCurrentDatabaseScope() !== expectedScope) break;
    const ops = await dbRepository.listOutbox();
    if (ops.length === 0) break;
    let progressed = false;
    for (const op of ops) {
      if (expectedScope && getCurrentDatabaseScope() !== expectedScope) return result;
      try {
        await replayOutboxOp(uid, op);
        await dbRepository.dequeueOutbox(op.id);
        result.synced += 1;
        progressed = true;
      } catch {
        result.failed += 1;
        progressed = false;
        break;
      }
    }
    if (!progressed) break;
  }
  return result;
}

async function pushNewerRecords<T extends { id: string; updatedAt?: string }>(
  cloudItems: any[],
  localItems: T[],
  send: (item: T) => Promise<void>
): Promise<number> {
  const cloudById = new Map<string, any>(
    (cloudItems || []).filter((c) => c && c.id).map((c) => [c.id as string, c])
  );
  let pushed = 0;
  for (const local of localItems) {
    const remote = cloudById.get(local.id);
    const localTime = String(local.updatedAt || '');
    const remoteTime = String(remote?.updatedAt || '');
    // Hanya dorong data yang belum ada di cloud atau lebih baru dari cloud.
    // Cache lama tidak pernah menimpa data cloud yang lebih baru.
    if (!remote || localTime > remoteTime) {
      await send(local);
      pushed += 1;
    }
  }
  return pushed;
}

/**
 * Sinkronisasi manual: lanjutkan outbox, dorong data lokal yang lebih baru,
 * lalu tarik data cloud ke SQLite. Bila jaringan gagal, data lokal tidak disentuh.
 */
export async function syncLocalToFirebase(userId?: string): Promise<{ success: boolean; message: string }> {
  if (!isFirebaseConfigured || getApps().length === 0) {
    return {
      success: false,
      message: 'Firebase belum dikonfigurasi. Masukkan kunci konfigurasi Firebase di src/services/firebase.ts atau file .env.',
    };
  }

  try {
    const uid = getUid(userId);
    if (!uid) {
      return {
        success: false,
        message: 'Silakan masuk (login) terlebih dahulu untuk menyinkronkan data ke Cloud Firestore.',
      };
    }

    await flushOutbox(uid);

    const cloud = await firestoreService.fetchAllCollections(uid);
    const [wallets, categories, transactions, budgetPlans, savingGoals, debts] = await Promise.all([
      dbRepository.getWallets(),
      dbRepository.getCategories(),
      dbRepository.getTransactions(100000),
      dbRepository.getBudgetPlans(),
      dbRepository.getSavingGoals(),
      dbRepository.getDebts(),
    ]);

    const pushedWallets = await pushNewerRecords(cloud.wallets.items, wallets, (w) =>
      firestoreService.setWallet(uid, w)
    );
    const pushedCategories = await pushNewerRecords(cloud.categories.items, categories, (c) =>
      firestoreService.addCategory(uid, c)
    );
    const pushedTransactions = await pushNewerRecords(cloud.transactions.items, transactions, (t) =>
      firestoreService.setTransactionDoc(uid, t)
    );
    const pushedBudgetPlans = await pushNewerRecords(cloud.budget_plans.items, budgetPlans, (p) =>
      firestoreService.setBudgetPlan(uid, p)
    );
    const pushedGoals = await pushNewerRecords(cloud.saving_goals.items, savingGoals, (g) =>
      firestoreService.setSavingGoal(uid, g)
    );
    const pushedDebts = await pushNewerRecords(cloud.debts.items, debts, (d) =>
      firestoreService.setDebt(uid, d)
    );

    // Tarik data cloud terbaru ke SQLite lokal (hanya snapshot server yang otoritatif).
    for (const [entity, data] of Object.entries(cloud)) {
      if (data.fromCache && data.items.length === 0) continue;
      await dbRepository.applyCloudCollection(entity as SyncEntity, data.items, {
        authoritative: !data.fromCache,
      });
    }

    const pushedTotal =
      pushedWallets + pushedCategories + pushedTransactions + pushedBudgetPlans + pushedGoals + pushedDebts;

    return {
      success: true,
      message: `Sinkronisasi selesai: ${pushedTotal} perubahan lokal dikirim ke Cloud Firestore dan data terbaru (${wallets.length} dompet, ${categories.length} kategori, ${transactions.length} transaksi, ${savingGoals.length} target tabungan, ${debts.length} catatan hutang) sudah diselaraskan.`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Gagal melakukan sinkronisasi ke Firebase. Data lokal tetap aman.',
    };
  }
}

