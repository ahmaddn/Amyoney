import {
  BudgetCategoryBreakdown,
  BudgetPlan,
  BudgetStatus,
  Category,
  CategoryBudgetStatus,
  Transaction,
} from '@/types/money';

export interface BudgetMetrics {
  totalAllocated: number;
  totalSpent: number;
  remaining: number; // negatif berarti defisit
  deficit: number; // 0 jika tidak defisit
  percentUsed: number; // tidak dibatasi 100%
  breakdown: BudgetCategoryBreakdown[];
  relevantExpenses: Transaction[];
  categoriesUnder: number;
  categoriesNear: number;
  categoriesOver: number;
  categoriesFullyUsed: number;
  categoriesNoSpending: number;
  isOver: boolean;
  isFullyUsed: boolean;
  hasSpending: boolean;
  isEmptyAllocation: boolean;
}

export interface ConsolidatedBudgetMetrics {
  planCount: number;
  sumOfPlanBudgets: number;
  uniqueTotalSpent: number;
  overlapTransactionCount: number;
  overlappingPlanPairs: { firstName: string; secondName: string }[];
  uniqueExpenses: Transaction[];
  categoryTotals: {
    catId: string;
    name: string;
    icon: string;
    color: string;
    spent: number;
    transactionCount: number;
  }[];
}

export const DELETED_CATEGORY_NAME = 'Kategori dihapus';
const DELETED_CATEGORY_COLOR = '#64748B';

export function parseLocalDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Tanggal hari ini menurut zona waktu perangkat (YYYY-MM-DD). */
export function getTodayDateString(): string {
  return toDateString(new Date());
}

export function addDays(value: string, days: number): string {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

export function isValidDateValue(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/** Rentang satu bulan penuh. monthIndex mengikuti Date.getMonth() (0-11). */
export function getMonthRange(year: number, monthIndex: number): { start: string; end: string } {
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 0);
  return { start: toDateString(start), end: toDateString(end) };
}

/** Rentang mingguan berdasarkan jumlah minggu (default 1 minggu = 7 hari). */
export function getWeekRange(startDate: string, weeks = 1): { start: string; end: string } {
  const safeWeeks = Math.max(1, Math.round(weeks));
  return { start: startDate, end: addDays(startDate, safeWeeks * 7 - 1) };
}

/** Sisa hari efektif dalam periode anggaran dari tanggal referensi hari ini. */
export function getBudgetRemainingDays(plan: BudgetPlan, today = getTodayDateString()): number {
  if (today < plan.startDate) {
    return Math.max(1, getDurationDays(plan.startDate, plan.endDate));
  }
  if (today > plan.endDate) {
    return 1;
  }
  return Math.max(1, getDurationDays(today, plan.endDate));
}

/** Jumlah hari inklusif antara dua tanggal. */
export function getDurationDays(startDate: string, endDate: string): number {
  if (!isValidDateValue(startDate) || !isValidDateValue(endDate)) return 0;
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(0, diff);
}

export function validateBudgetDates(startDate: string, endDate: string): string | null {
  if (!isValidDateValue(startDate) || !isValidDateValue(endDate)) {
    return 'Tanggal mulai dan selesai harus diisi dengan benar.';
  }
  if (endDate < startDate) {
    return 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.';
  }
  return null;
}

export function deriveBudgetStatus(plan: BudgetPlan, today = getTodayDateString()): BudgetStatus {
  if (plan.archived) return 'archived';
  if (today < plan.startDate) return 'upcoming';
  if (today > plan.endDate) return 'completed';
  return 'active';
}

export function getCategoryBudgetStatus(allocated: number, spent: number): CategoryBudgetStatus {
  if (spent <= 0) return 'no_spending';
  if (spent > allocated) return 'over';
  if (spent === allocated) return 'fully_used';
  if (allocated > 0 && spent / allocated >= 0.8) return 'near';
  return 'under';
}

/** Urutan prioritas tampilan kategori: melebihi, mendekati/tepat habis, normal, belum ada pengeluaran. */
export function getCategorySortRank(status: CategoryBudgetStatus): number {
  switch (status) {
    case 'over':
      return 0;
    case 'near':
    case 'fully_used':
      return 1;
    case 'under':
      return 2;
    case 'no_spending':
      return 3;
  }
}

export function getCategoryStatusLabel(status: CategoryBudgetStatus): string {
  switch (status) {
    case 'over':
      return 'Melebihi Anggaran';
    case 'fully_used':
      return 'Tepat Habis';
    case 'near':
      return 'Mendekati Batas';
    case 'under':
      return 'Di Bawah Anggaran';
    case 'no_spending':
      return 'Belum Ada Pengeluaran';
  }
}

export function getPeriodTypeLabel(periodType: BudgetPlan['periodType']): string {
  switch (periodType) {
    case 'monthly':
      return 'Bulanan';
    case 'weekly':
      return 'Mingguan';
    case 'custom':
      return 'Kustom';
  }
}

export function getBudgetStatusLabel(status: BudgetStatus): string {
  switch (status) {
    case 'active':
      return 'Aktif';
    case 'completed':
      return 'Selesai';
    case 'upcoming':
      return 'Belum Mulai';
    case 'archived':
      return 'Diarsipkan';
  }
}

export function formatBudgetDate(value: string): string {
  if (!isValidDateValue(value)) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseLocalDate(value));
}

export function formatBudgetDateRange(startDate: string, endDate: string): string {
  return `${formatBudgetDate(startDate)} - ${formatBudgetDate(endDate)}`;
}

export function formatCreatedAt(value: string): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function parseAmountInput(value: string): number {
  const digits = value.replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function sumAllocations(allocations: { [categoryId: string]: number } | undefined): number {
  if (!allocations) return 0;
  return Object.values(allocations).reduce((sum, value) => {
    return sum + (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);
  }, 0);
}

export interface BudgetPlanInput {
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  allocations: { [categoryId: string]: number };
}

/** Validasi data anggaran sebelum disimpan. Mengembalikan pesan kesalahan atau null bila valid. */
export function validateBudgetPlanInput(input: BudgetPlanInput): string | null {
  if (!input.name || !input.name.trim()) {
    return 'Nama anggaran wajib diisi.';
  }
  const dateError = validateBudgetDates(input.startDate, input.endDate);
  if (dateError) return dateError;

  for (const [catId, amount] of Object.entries(input.allocations || {})) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return `Alokasi untuk kategori ${catId} harus lebih besar dari 0.`;
    }
  }
  return null;
}

/** Bersihkan alokasi: hanya simpan nominal > 0 dan bulatkan nilai. */
export function sanitizeAllocations(
  allocations: { [categoryId: string]: number } | undefined
): { [categoryId: string]: number } {
  const result: { [categoryId: string]: number } = {};
  if (!allocations) return result;
  Object.entries(allocations).forEach(([catId, value]) => {
    const amount = Math.round(Number(value));
    if (Number.isFinite(amount) && amount > 0) {
      result[catId] = amount;
    }
  });
  return result;
}

/**
 * Hitung seluruh metrik anggaran dari transaksi aktual.
 * Hanya transaksi pengeluaran pada periode anggaran dan kategori yang dialokasikan yang dihitung.
 */
export function computeBudgetMetrics(
  plan: BudgetPlan,
  transactions: Transaction[],
  categories: Category[]
): BudgetMetrics {
  const allocationEntries = Object.entries(plan.allocations || {}).filter(([, amount]) => {
    return typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  });

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const allocatedCategoryIds = new Set(allocationEntries.map(([catId]) => catId));

  const relevantExpenses = transactions.filter((tx) => {
    return (
      tx.type === 'expense' &&
      tx.date >= plan.startDate &&
      tx.date <= plan.endDate &&
      Boolean(tx.categoryId) &&
      allocatedCategoryIds.has(tx.categoryId as string)
    );
  });

  const spentByCategory = new Map<string, number>();
  let totalSpent = 0;
  for (const tx of relevantExpenses) {
    const catId = tx.categoryId as string;
    const next = (spentByCategory.get(catId) || 0) + tx.amount;
    spentByCategory.set(catId, next);
    totalSpent += tx.amount;
  }

  const breakdown: BudgetCategoryBreakdown[] = allocationEntries.map(([catId, allocated]) => {
    const category = categoryMap.get(catId);
    const spent = spentByCategory.get(catId) || 0;
    const remaining = allocated - spent;
    const percentUsed = allocated > 0 ? (spent / allocated) * 100 : 0;
    const status = getCategoryBudgetStatus(allocated, spent);
    return {
      catId,
      name: category ? category.name : DELETED_CATEGORY_NAME,
      icon: category?.icon || 'pricetag-outline',
      color: category?.color || DELETED_CATEGORY_COLOR,
      categoryExists: Boolean(category),
      allocated,
      spent,
      remaining,
      percentUsed,
      status,
      isOver: spent > allocated,
    };
  });

  breakdown.sort((a, b) => {
    const rankDiff = getCategorySortRank(a.status) - getCategorySortRank(b.status);
    if (rankDiff !== 0) return rankDiff;
    if (b.percentUsed !== a.percentUsed) return b.percentUsed - a.percentUsed;
    return b.allocated - a.allocated;
  });

  const totalAllocated = allocationEntries.reduce((sum, [, amount]) => sum + amount, 0);
  const remaining = totalAllocated - totalSpent;
  const deficit = remaining < 0 ? Math.abs(remaining) : 0;
  const percentUsed = totalAllocated > 0 ? (totalSpent / totalAllocated) * 100 : 0;

  return {
    totalAllocated,
    totalSpent,
    remaining,
    deficit,
    percentUsed,
    breakdown,
    relevantExpenses,
    categoriesUnder: breakdown.filter((b) => b.status === 'under' || b.status === 'near').length,
    categoriesNear: breakdown.filter((b) => b.status === 'near').length,
    categoriesOver: breakdown.filter((b) => b.status === 'over').length,
    categoriesFullyUsed: breakdown.filter((b) => b.status === 'fully_used').length,
    categoriesNoSpending: breakdown.filter((b) => b.status === 'no_spending').length,
    isOver: totalSpent > totalAllocated,
    isFullyUsed: totalAllocated > 0 && totalSpent === totalAllocated,
    hasSpending: totalSpent > 0,
    isEmptyAllocation: totalAllocated <= 0,
  };
}

/**
 * Laporan konsolidasi lintas anggaran tanpa menghitung ganda transaksi yang sama
 * saat dua atau lebih anggaran memiliki periode yang tumpang tindih.
 */
export function computeConsolidatedMetrics(
  plans: BudgetPlan[],
  transactions: Transaction[],
  categories: Category[]
): ConsolidatedBudgetMetrics {
  const activePlans = plans.filter((p) => !p.archived);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const uniqueTxMap = new Map<string, Transaction>();
  const txPlanHitCounts = new Map<string, number>();

  for (const plan of activePlans) {
    const allocatedIds = new Set(
      Object.entries(plan.allocations || {})
        .filter(([, amount]) => typeof amount === 'number' && Number.isFinite(amount) && amount > 0)
        .map(([catId]) => catId)
    );
    if (allocatedIds.size === 0) continue;

    for (const tx of transactions) {
      if (
        tx.type === 'expense' &&
        tx.date >= plan.startDate &&
        tx.date <= plan.endDate &&
        tx.categoryId &&
        allocatedIds.has(tx.categoryId)
      ) {
        uniqueTxMap.set(tx.id, tx);
        txPlanHitCounts.set(tx.id, (txPlanHitCounts.get(tx.id) || 0) + 1);
      }
    }
  }

  const overlappingPlanPairs: { firstName: string; secondName: string }[] = [];
  for (let i = 0; i < activePlans.length; i++) {
    for (let j = i + 1; j < activePlans.length; j++) {
      const a = activePlans[i];
      const b = activePlans[j];
      if (a.startDate <= b.endDate && b.startDate <= a.endDate) {
        overlappingPlanPairs.push({ firstName: a.name, secondName: b.name });
      }
    }
  }

  const uniqueExpenses = Array.from(uniqueTxMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  let uniqueTotalSpent = 0;
  let overlapTransactionCount = 0;

  const byCategory = new Map<string, { spent: number; count: number }>();
  for (const tx of uniqueExpenses) {
    uniqueTotalSpent += tx.amount;
    if ((txPlanHitCounts.get(tx.id) || 0) > 1) {
      overlapTransactionCount += 1;
    }
    const catId = tx.categoryId as string;
    const prev = byCategory.get(catId) || { spent: 0, count: 0 };
    byCategory.set(catId, { spent: prev.spent + tx.amount, count: prev.count + 1 });
  }

  const categoryTotals = Array.from(byCategory.entries())
    .map(([catId, data]) => {
      const cat = categoryMap.get(catId);
      return {
        catId,
        name: cat ? cat.name : DELETED_CATEGORY_NAME,
        icon: cat?.icon || 'pricetag-outline',
        color: cat?.color || DELETED_CATEGORY_COLOR,
        spent: data.spent,
        transactionCount: data.count,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  return {
    planCount: activePlans.length,
    sumOfPlanBudgets: activePlans.reduce((sum, p) => sum + sumAllocations(p.allocations), 0),
    uniqueTotalSpent,
    overlapTransactionCount,
    overlappingPlanPairs,
    uniqueExpenses,
    categoryTotals,
  };
}

/** Urutan daftar anggaran: aktif, belum mulai, selesai, diarsipkan. */
export function sortBudgetPlans(plans: BudgetPlan[], today = getTodayDateString()): BudgetPlan[] {
  const statusRank: Record<BudgetStatus, number> = {
    active: 0,
    upcoming: 1,
    completed: 2,
    archived: 3,
  };
  return [...plans].sort((a, b) => {
    const sa = deriveBudgetStatus(a, today);
    const sb = deriveBudgetStatus(b, today);
    const rankDiff = statusRank[sa] - statusRank[sb];
    if (rankDiff !== 0) return rankDiff;
    if (sa === 'active' && sb === 'active') {
      return a.endDate.localeCompare(b.endDate) || b.createdAt.localeCompare(a.createdAt);
    }
    if (sa === 'upcoming' && sb === 'upcoming') {
      return a.startDate.localeCompare(b.startDate);
    }
    return b.startDate.localeCompare(a.startDate) || b.createdAt.localeCompare(a.createdAt);
  });
}
