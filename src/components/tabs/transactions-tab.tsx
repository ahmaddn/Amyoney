import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmationModal } from '@/components/money/confirmation-modal';
import { EmptyState } from '@/components/money/empty-state';
import { TransactionItem } from '@/components/money/transaction-item';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAppTheme } from '@/context/theme-context';
import { useMoneyData } from '@/hooks/use-money-data';
import { Transaction, TransactionType } from '@/types/money';
import { formatDateIndo, formatRupiah } from '@/utils/format';
import { parseLocalDate } from '@/utils/budget';

type FilterType = 'all' | TransactionType;
type GroupMode = 'all' | 'daily' | 'monthly';

export function TransactionsTab() {
  const { colors, currency } = useAppTheme();
  const { transactions, categories, wallets, deleteTransaction } = useMoneyData();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [groupMode, setGroupMode] = useState<GroupMode>('daily');
  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(null);

  const totalExpense = useMemo(
    () => transactions.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );
  const totalIncome = useMemo(
    () => transactions.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );
  const netCashFlow = totalIncome - totalExpense;

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const matchesType = filterType === 'all' || tx.type === filterType;
      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      const catName = cat?.name.toLowerCase() ?? '';
      const note = (tx.note ?? '').toLowerCase();
      const query = search.toLowerCase();
      const matchesSearch = !query || note.includes(query) || catName.includes(query);
      return matchesType && matchesSearch;
    });
  }, [transactions, filterType, categoryMap, search]);

  // Rekap Per Hari (Daily Grouping)
  const dailyGroups = useMemo(() => {
    const groups: Record<
      string,
      {
        date: string;
        transactions: Transaction[];
        totalExpense: number;
        totalIncome: number;
        net: number;
      }
    > = {};

    for (const tx of filteredTransactions) {
      const dayKey = tx.date ? tx.date.slice(0, 10) : 'Tanpa Tanggal';
      if (!groups[dayKey]) {
        groups[dayKey] = {
          date: dayKey,
          transactions: [],
          totalExpense: 0,
          totalIncome: 0,
          net: 0,
        };
      }
      groups[dayKey].transactions.push(tx);
      if (tx.type === 'expense') {
        groups[dayKey].totalExpense += tx.amount;
        groups[dayKey].net -= tx.amount;
      } else if (tx.type === 'income') {
        groups[dayKey].totalIncome += tx.amount;
        groups[dayKey].net += tx.amount;
      }
    }

    return Object.values(groups).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredTransactions]);

  // Rekap Per Bulan (Monthly Grouping)
  const monthlyGroups = useMemo(() => {
    const groups: Record<
      string,
      {
        monthKey: string;
        monthLabel: string;
        transactions: Transaction[];
        totalExpense: number;
        totalIncome: number;
        net: number;
      }
    > = {};

    for (const tx of filteredTransactions) {
      const monthKey = tx.date ? tx.date.slice(0, 7) : 'Tanpa Bulan';
      if (!groups[monthKey]) {
        let monthLabel = monthKey;
        try {
          if (tx.date) {
            const d = parseLocalDate(tx.date);
            monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
          }
        } catch {
          // fallback
        }

        groups[monthKey] = {
          monthKey,
          monthLabel,
          transactions: [],
          totalExpense: 0,
          totalIncome: 0,
          net: 0,
        };
      }
      groups[monthKey].transactions.push(tx);
      if (tx.type === 'expense') {
        groups[monthKey].totalExpense += tx.amount;
        groups[monthKey].net -= tx.amount;
      } else if (tx.type === 'income') {
        groups[monthKey].totalIncome += tx.amount;
        groups[monthKey].net += tx.amount;
      }
    }

    return Object.values(groups).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [filteredTransactions]);

  const filterTabs: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'expense', label: 'Pengeluaran' },
    { key: 'income', label: 'Pemasukan' },
    { key: 'transfer', label: 'Transfer' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* 1. Header Langit Pastel Ethereal ala Kippo */}
      <LinearGradient
        colors={colors.headerGradient}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.heroHeaderArea}
      >
        <View style={styles.responsiveContainer}>
          {/* Header Title & Mode Toggle Baris Tunggal */}
          <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.topTitleRow}>
            <ThemedText style={[styles.screenTitle, { color: colors.text }]}>
              Riwayat Transaksi
            </ThemedText>

            {/* Toggle Tampilan: Harian vs Bulanan (Kompak & Elegan) */}
            <View style={[styles.modeTogglePill, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mode Harian"
                style={[
                  styles.modeToggleBtn,
                  groupMode === 'daily' && { backgroundColor: colors.brandPrimary },
                ]}
                onPress={() => setGroupMode('daily')}
              >
                <ThemedText
                  style={[
                    styles.modeToggleText,
                    { color: groupMode === 'daily' ? '#FFFFFF' : colors.textSecondary },
                    groupMode === 'daily' && { fontWeight: '700' },
                  ]}
                >
                  Harian
                </ThemedText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mode Bulanan"
                style={[
                  styles.modeToggleBtn,
                  groupMode === 'monthly' && { backgroundColor: colors.brandPrimary },
                ]}
                onPress={() => setGroupMode('monthly')}
              >
                <ThemedText
                  style={[
                    styles.modeToggleText,
                    { color: groupMode === 'monthly' ? '#FFFFFF' : colors.textSecondary },
                    groupMode === 'monthly' && { fontWeight: '700' },
                  ]}
                >
                  Bulanan
                </ThemedText>
              </Pressable>
            </View>
          </Animated.View>

          {/* Metric Summary Cards di Desktop */}
          {isDesktop && (
            <Animated.View entering={FadeInDown.delay(60).duration(300)} style={styles.desktopMetricsRow}>
              <View style={[styles.metricCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.metricLabel, { color: colors.textSecondary }]}>Total Pemasukan</ThemedText>
                <ThemedText style={[styles.metricValue, { color: colors.income }]}>
                  +{formatRupiah(totalIncome, currency)}
                </ThemedText>
              </View>

              <View style={[styles.metricCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.metricLabel, { color: colors.textSecondary }]}>Total Pengeluaran</ThemedText>
                <ThemedText style={[styles.metricValue, { color: colors.expense }]}>
                  -{formatRupiah(totalExpense, currency)}
                </ThemedText>
              </View>

              <View style={[styles.metricCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.metricLabel, { color: colors.textSecondary }]}>Arus Kas Bersih</ThemedText>
                <ThemedText style={[styles.metricValue, { color: netCashFlow >= 0 ? colors.income : colors.expense }]}>
                  {formatRupiah(netCashFlow, currency)}
                </ThemedText>
              </View>
            </Animated.View>
          )}

          {/* Toolbar Ramping: Input Pencarian */}
          <Animated.View entering={FadeInDown.delay(80).duration(300).springify()} style={styles.searchWrapper}>
            <Ionicons name="search-outline" size={16} color={colors.textSecondary} style={styles.searchIcon} />
            <TextInput
              style={[
                styles.searchInput,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="Cari mutasi atau catatan..."
              placeholderTextColor={colors.textSecondary}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} hitSlop={8} style={styles.searchClearBtn}>
                <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
              </Pressable>
            )}
          </Animated.View>

          {/* Segmented Filter Pills (Scrollable Horizontal Ramping) */}
          <Animated.View entering={FadeInDown.delay(120).duration(300).springify()}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {filterTabs.map((f) => {
                const isActive = filterType === f.key;
                return (
                  <Pressable
                    key={f.key}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter ${f.label}`}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: isActive ? colors.brandAccent : colors.backgroundElement,
                        borderColor: isActive ? colors.brandAccent : colors.border,
                      },
                    ]}
                    onPress={() => setFilterType(f.key)}
                  >
                    <ThemedText
                      style={[
                        styles.filterPillText,
                        { color: isActive ? '#FFFFFF' : colors.textSecondary },
                        isActive && { fontWeight: '700' },
                      ]}
                      numberOfLines={1}
                    >
                      {f.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </View>
      </LinearGradient>

      {/* Konten Berdasarkan Mode Rekap */}
      <View style={[styles.bodyContentArea, styles.responsiveContainer]}>
      <Animated.View entering={FadeInDown.delay(200).duration(350).springify()}>
        {filteredTransactions.length === 0 ? (
          <EmptyState
            title="Tidak Ada Transaksi"
            description={
              search
                ? `Tidak ditemukan mutasi yang sesuai dengan kata kunci "${search}".`
                : 'Belum ada transaksi pada kategori filter ini.'
            }
          />
        ) : groupMode === 'daily' ? (
          // 1. REKAP HARIAN
          dailyGroups.map((group) => (
            <View
              key={group.date}
              style={[
                styles.groupCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              {/* Header Rekap Hari */}
              <View style={[styles.groupHeader, { borderBottomColor: colors.border, backgroundColor: colors.backgroundSelected }]}>
                <View>
                  <ThemedText style={[styles.groupDateText, { color: colors.text }]}>
                    {formatDateIndo(group.date)}
                  </ThemedText>
                  <ThemedText style={[styles.groupSubCount, { color: colors.textSecondary }]}>
                    {group.transactions.length} Transaksi
                  </ThemedText>
                </View>
                <View style={styles.groupTotalCol}>
                  {group.totalExpense > 0 && (
                    <ThemedText style={[styles.groupExpenseText, { color: colors.expense }]}>
                      Keluar: -{formatRupiah(group.totalExpense, currency)}
                    </ThemedText>
                  )}
                  {group.totalIncome > 0 && (
                    <ThemedText style={[styles.groupIncomeText, { color: colors.income }]}>
                      Masuk: +{formatRupiah(group.totalIncome, currency)}
                    </ThemedText>
                  )}
                </View>
              </View>

              {/* Daftar Transaksi Hari Tersebut */}
              <View style={styles.groupItemsContainer}>
                {group.transactions.map((tx) => (
                  <TransactionItem
                    key={tx.id}
                    transaction={tx}
                    category={tx.categoryId ? categoryMap.get(tx.categoryId) : undefined}
                    wallet={walletMap.get(tx.walletId)}
                    toWallet={tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined}
                    onPressDelete={(id) => setTransactionToDelete(id)}
                  />
                ))}
              </View>
            </View>
          ))
        ) : groupMode === 'monthly' ? (
          // 2. REKAP BULANAN
          monthlyGroups.map((group) => (
            <View
              key={group.monthKey}
              style={[
                styles.groupCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              {/* Header Rekap Bulan */}
              <View style={[styles.groupHeader, { borderBottomColor: colors.border, backgroundColor: colors.backgroundSelected }]}>
                <View>
                  <ThemedText style={[styles.groupDateText, { color: colors.text }]}>
                    {group.monthLabel}
                  </ThemedText>
                  <ThemedText style={[styles.groupSubCount, { color: colors.textSecondary }]}>
                    {group.transactions.length} Total Transaksi
                  </ThemedText>
                </View>
                <View style={styles.groupTotalCol}>
                  <ThemedText style={[styles.groupExpenseText, { color: colors.expense }]}>
                    Keluar: -{formatRupiah(group.totalExpense, currency)}
                  </ThemedText>
                  <ThemedText style={[styles.groupIncomeText, { color: colors.income }]}>
                    Masuk: +{formatRupiah(group.totalIncome, currency)}
                  </ThemedText>
                </View>
              </View>

              {/* Daftar Transaksi Bulan Tersebut */}
              <View style={styles.groupItemsContainer}>
                {group.transactions.map((tx) => (
                  <TransactionItem
                    key={tx.id}
                    transaction={tx}
                    category={tx.categoryId ? categoryMap.get(tx.categoryId) : undefined}
                    wallet={walletMap.get(tx.walletId)}
                    toWallet={tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined}
                    onPressDelete={(id) => setTransactionToDelete(id)}
                  />
                ))}
              </View>
            </View>
          ))
        ) : (
          // 3. DAFTAR SEMUA TRANSAKSI - TAMPILKAN HEADER TANGGAL BERSIH
          dailyGroups.map((group) => (
            <View
              key={group.date}
              style={[
                styles.groupCard,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
              ]}
            >
              {/* Header Tanggal Bersih untuk Tab Semua */}
              <View style={[styles.allGroupHeader, { borderBottomColor: colors.border, backgroundColor: colors.backgroundSelected }]}>
                <ThemedText style={[styles.groupDateText, { color: colors.text }]}>
                  {formatDateIndo(group.date)}
                </ThemedText>
                <ThemedText style={[styles.groupSubCount, { color: colors.textSecondary }]}>
                  {group.transactions.length} Transaksi
                </ThemedText>
              </View>

              {/* Daftar Transaksi Hari Tersebut */}
              <View style={styles.groupItemsContainer}>
                {group.transactions.map((tx) => (
                  <TransactionItem
                    key={tx.id}
                    transaction={tx}
                    category={tx.categoryId ? categoryMap.get(tx.categoryId) : undefined}
                    wallet={walletMap.get(tx.walletId)}
                    toWallet={tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined}
                    onPressDelete={(id) => setTransactionToDelete(id)}
                  />
                ))}
              </View>
            </View>
          ))
        )}
      </Animated.View>
      </View>

      <ConfirmationModal
        visible={Boolean(transactionToDelete)}
        title="Hapus Transaksi?"
        message="Transaksi yang dihapus tidak dapat dikembalikan dan saldo dompet akan disesuaikan kembali."
        confirmLabel="Hapus"
        onConfirm={async () => {
          if (transactionToDelete) {
            await deleteTransaction(transactionToDelete);
            setTransactionToDelete(null);
          }
        }}
        onCancel={() => setTransactionToDelete(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 110,
  },
  responsiveContainer: {
    width: '100%',
    maxWidth: 1140,
    alignSelf: 'center',
  },
  desktopMetricsRow: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: 18,
  },
  metricCard: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  toolbarContainer: {
    marginVertical: 12,
  },
  toolbarDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  searchWrapper: {
    position: 'relative',
    justifyContent: 'center',
    marginVertical: 10,
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
  },
  searchClearBtn: {
    position: 'absolute',
    right: 14,
    zIndex: 1,
  },
  heroHeaderArea: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
  },
  bodyContentArea: {
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  topTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modeTogglePill: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  modeToggleBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  modeToggleText: {
    fontSize: 11,
    fontWeight: '500',
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  searchInput: {
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    paddingLeft: 38,
    paddingRight: 38,
    fontSize: 13,
  },
  groupModeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  groupModeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupModeBtnText: {
    fontSize: 12,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 16,
  },
  filterPill: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
  },
  groupCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  allGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  groupDateText: {
    fontSize: 14,
    fontWeight: '700',
  },
  groupSubCount: {
    fontSize: 11,
    marginTop: 1,
  },
  groupTotalCol: {
    alignItems: 'flex-end',
  },
  groupExpenseText: {
    fontSize: 12,
    fontWeight: '700',
  },
  groupIncomeText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 1,
  },
  groupItemsContainer: {
    paddingHorizontal: 16,
  },
  flatListCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
});
