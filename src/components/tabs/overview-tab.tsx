import { useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmationModal } from '@/components/money/confirmation-modal';
import { EmptyState } from '@/components/money/empty-state';
import { KippoBudgetMiniCard } from '@/components/money/kippo-budget-card';
import { ManageWalletsModal } from '@/components/money/manage-wallets-modal';
import { TransactionItem } from '@/components/money/transaction-item';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { useMoneyData } from '@/hooks/use-money-data';
import { formatRupiah } from '@/utils/format';

interface OverviewTabProps {
  onOpenAddModal: (type?: 'expense' | 'income' | 'transfer', autoScan?: boolean) => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onOpenBudget: () => void;
  onOpenStats: () => void;
  onOpenSavings?: () => void;
  onOpenTransactions?: () => void;
  onRequireAuth: (featureName: string) => void;
}

export function OverviewTab({
  onOpenAddModal,
  onOpenAuth,
  onOpenSettings,
  onOpenBudget,
  onOpenStats,
  onOpenSavings,
  onOpenTransactions,
  onRequireAuth,
}: OverviewTabProps) {
  const { colors, resolvedTheme, currency } = useAppTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;

  const {
    loading,
    wallets,
    categories,
    transactions,
    overview,
    budgetProgress,
    refresh,
    deleteTransaction,
    updateWallet,
    addWallet,
    deleteWallet,
    resetAllWalletBalances,
  } = useMoneyData();

  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(null);
  const [isResetWalletsModalOpen, setIsResetWalletsModalOpen] = useState(false);
  const [isManageWalletsModalOpen, setIsManageWalletsModalOpen] = useState(false);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const recentTransactions = transactions.slice(0, 5);

  // Perhitungan sisa hari bulan ini
  const today = new Date();
  const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDayOfMonth - today.getDate());

  // Saldo aman bulanan (Safe to spend)
  const remainingBudget = Math.max(0, overview.totalAllocatedBudget - overview.totalBudgetSpent);
  const dailySafeToSpend = Math.round(remainingBudget / daysLeft);

  // Di bawah 560px keempat tombol aksi cepat dibagi rata dua kolom; di layar lebih lebar lebarnya mengikuti isi.
  const shortcutPillBase = [styles.quickShortcutPill, width < 560 ? styles.quickShortcutPillCompact : null];

  return (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { backgroundColor: colors.background }]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.brandPrimary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Header Langit Pastel Ethereal ala Kippo (LinearGradient memudar mulus) */}
      <LinearGradient
        colors={colors.headerGradient}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.heroSkyGradient}
      >
        <View style={styles.responsiveContainer}>
          <Animated.View entering={FadeInDown.duration(280)} style={styles.topHeader}>
            <View style={styles.logoRow}>
              <ThemedText style={[styles.brandLogoText, { color: colors.text }]}>
                amyoney<ThemedText style={{ color: colors.brandAccent }}>.</ThemedText>
              </ThemedText>
            </View>

            <View style={styles.headerRightActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Statistik"
                style={[
                  styles.headerIconBtn,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: resolvedTheme === 'dark' ? colors.border : 'rgba(255, 255, 255, 0.6)',
                  },
                ]}
                onPress={onOpenStats}
              >
                <Ionicons name="pie-chart-outline" size={17} color={colors.text} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Pengaturan"
                style={[
                  styles.headerAvatarBtn,
                  {
                    backgroundColor: colors.backgroundSelected,
                    borderColor: resolvedTheme === 'dark' ? colors.border : 'rgba(255, 255, 255, 0.6)',
                  },
                ]}
                onPress={onOpenSettings}
              >
                <Ionicons name="person-circle-outline" size={24} color={colors.brandPrimary} />
              </Pressable>
            </View>
          </Animated.View>

          {/* Hero Row: Responsive Side-by-Side on Desktop, Stack on Mobile */}
          <View style={[styles.heroRow, isDesktop && styles.heroRowDesktop]}>
            {/* 2. "Batas Aman Belanja" Nominal Bersih Menonjol (Sesuai persis dengan Kippo) */}
            <Animated.View
              entering={FadeInDown.delay(60).duration(300)}
              style={[styles.safeToSpendSection, isDesktop && { flex: 1, marginBottom: 0 }]}
            >
              <View style={styles.safeToSpendLabelRow}>
                <ThemedText style={[styles.safeToSpendLabel, { color: colors.textSecondary }]}>
                  Batas Aman Belanja
                </ThemedText>
                <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
              </View>

              <ThemedText
                style={[styles.safeToSpendAmount, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {formatRupiah(overview.totalAllocatedBudget > 0 ? remainingBudget : overview.totalBalance, currency)}
              </ThemedText>

              <ThemedText style={[styles.safeToSpendSubtitle, { color: colors.textSecondary }]}>
                {overview.totalAllocatedBudget > 0
                  ? `${daysLeft} hari tersisa bulan ini, aman belanja ${formatRupiah(dailySafeToSpend, currency)}/hari`
                  : 'Atur pagu bulanan untuk memantau batas belanja harian yang aman'}
              </ThemedText>
            </Animated.View>

            {/* 3. Floating "Saldo Keseluruhan" Card Bersih Melayang dengan Ilustrasi Koin & Kartu */}
            <Animated.View
              entering={FadeInDown.delay(120).duration(320)}
              style={[isDesktop && { width: 380, maxWidth: '45%' }]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kelola Dompet dan Saldo"
                style={[
                  styles.currentBalanceCard,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.border,
                    shadowColor: '#000000',
                  },
                ]}
                onPress={() => setIsManageWalletsModalOpen(true)}
              >
                <View style={styles.balanceCardLeft}>
                  <ThemedText style={[styles.currentBalanceLabel, { color: colors.textSecondary }]}>
                    Saldo Keseluruhan
                  </ThemedText>
                  <ThemedText style={[styles.currentBalanceValue, { color: colors.text }]}>
                    {formatRupiah(overview.totalBalance, currency)}
                  </ThemedText>
                </View>

                <View style={styles.balanceCardRight}>
                  {/* Ilustrasi Kluster Koin Emas & Kartu Hitam ala Kippo */}
                  <View style={styles.cardGraphicCluster}>
                    <View style={styles.coinGoldBack} />
                    <View style={styles.coinGoldFront} />
                    <View style={styles.miniBlackCard}>
                      <View style={styles.miniCardChip} />
                      <View style={styles.miniCardLine} />
                    </View>
                  </View>

                  <View style={[styles.arrowCircleBtn, { backgroundColor: colors.backgroundSelected }]}>
                    <Ionicons name="arrow-forward" size={16} color={colors.text} />
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </View>

          {/* Quick Action Shortcuts Per Halaman Beranda (Tidak Menumpuk, Ramping & Responsif) */}
          <Animated.View entering={FadeInDown.delay(150).duration(320)} style={styles.quickShortcutsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Catat Pengeluaran Cepat"
              style={[...shortcutPillBase, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
              onPress={() => onOpenAddModal('expense')}
            >
              <View style={[styles.quickShortcutIcon, { backgroundColor: colors.expenseBg }]}>
                <Ionicons name="arrow-up" size={14} color={colors.expense} />
              </View>
              <ThemedText numberOfLines={1} style={[styles.quickShortcutText, { color: colors.text }]}>Pengeluaran</ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Catat Pemasukan Cepat"
              style={[...shortcutPillBase, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
              onPress={() => onOpenAddModal('income')}
            >
              <View style={[styles.quickShortcutIcon, { backgroundColor: colors.incomeBg }]}>
                <Ionicons name="arrow-down" size={14} color={colors.income} />
              </View>
              <ThemedText numberOfLines={1} style={[styles.quickShortcutText, { color: colors.text }]}>Pemasukan</ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Transfer Antar Dompet"
              style={[...shortcutPillBase, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
              onPress={() => onOpenAddModal('transfer')}
            >
              <View style={[styles.quickShortcutIcon, { backgroundColor: colors.backgroundSelected }]}>
                <Ionicons name="swap-horizontal" size={14} color={colors.brandPrimary} />
              </View>
              <ThemedText numberOfLines={1} style={[styles.quickShortcutText, { color: colors.text }]}>Transfer</ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pindai Struk Foto"
              style={[...shortcutPillBase, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
              onPress={() => onOpenAddModal('expense', true)}
            >
              <View style={[styles.quickShortcutIcon, { backgroundColor: colors.backgroundSelected }]}>
                <Ionicons name="camera-outline" size={14} color={colors.brandAccent} />
              </View>
              <ThemedText numberOfLines={1} style={[styles.quickShortcutText, { color: colors.text }]}>Pindai Struk</ThemedText>
            </Pressable>
          </Animated.View>
        </View>
      </LinearGradient>

      {/* Konten Bagian Bawah: Kategori Anggaran & Aktivitas Terkini Terbuka */}
      <View style={[styles.bodyContentArea, styles.responsiveContainer]}>
        {/* 4. Kategori Anggaran Horizontal Slider / Desktop Grid */}
        <Animated.View entering={FadeInDown.delay(180).duration(340)} style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
              Kategori Anggaran
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kelola Pagu Anggaran"
              onPress={onOpenBudget}
            >
              <ThemedText style={[styles.seeAllText, { color: colors.brandPrimary }]}>
                Atur Pagu →
              </ThemedText>
            </Pressable>
          </View>

          {budgetProgress.length === 0 ? (
            <Pressable
              style={[styles.emptyBudgetCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
              onPress={onOpenBudget}
            >
              <Ionicons name="add-circle-outline" size={24} color={colors.brandPrimary} />
              <ThemedText style={[styles.emptyBudgetText, { color: colors.textSecondary }]}>
                Tentukan pagu bulanan pertama Anda
              </ThemedText>
            </Pressable>
          ) : isDesktop ? (
            <View style={styles.budgetDesktopGrid}>
              {budgetProgress.map((bp) => (
                <KippoBudgetMiniCard
                  key={bp.category.id}
                  progress={bp}
                  onPress={onOpenBudget}
                  style={styles.budgetDesktopCard}
                />
              ))}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.budgetCarousel}>
              {budgetProgress.map((bp) => (
                <KippoBudgetMiniCard key={bp.category.id} progress={bp} onPress={onOpenBudget} />
              ))}
            </ScrollView>
          )}
        </Animated.View>

        {/* 5. Aktivitas Terkini List Bersih & Terbuka (Tanpa kotak gelap kaku) */}
        <Animated.View entering={FadeInDown.delay(240).duration(360)} style={styles.sectionContainer}>
          <View style={styles.sectionHeaderRow}>
            <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
              Aktivitas Terkini
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lihat Seluruh Riwayat Transaksi"
              onPress={onOpenTransactions}
            >
              <ThemedText style={[styles.seeAllText, { color: colors.brandPrimary }]}>
                Lihat Semua ({transactions.length}) →
              </ThemedText>
            </Pressable>
          </View>

          {recentTransactions.length === 0 ? (
            <EmptyState
              title="Belum Ada Transaksi"
              description="Mulai catat transaksi pertama Anda dengan menekan tombol (+) di bawah."
            />
          ) : (
            <View
              style={[
                styles.openListContainer,
                isDesktop && styles.recentActivityDesktopCard,
                {
                  backgroundColor: isDesktop ? colors.backgroundElement : 'transparent',
                  borderColor: colors.border,
                },
              ]}
            >
              {recentTransactions.map((tx) => (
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
          )}
        </Animated.View>
      </View>

      {/* Modal Konfirmasi Hapus Transaksi */}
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

      {/* Modal Kelola Saldo Dompet */}
      <ManageWalletsModal
        visible={isManageWalletsModalOpen}
        wallets={wallets}
        onUpdateWallet={updateWallet}
        onAddWallet={async (w) => {
          await addWallet(w);
        }}
        onDeleteWallet={deleteWallet}
        onClose={() => setIsManageWalletsModalOpen(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 110, // Ruang lega untuk dock tab bar di bawah
  },
  responsiveContainer: {
    width: '100%',
    maxWidth: 1140,
    alignSelf: 'center',
  },
  heroRow: {
    gap: 16,
  },
  heroRowDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 24,
  },
  heroSkyGradient: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 28,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogoText: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  safeToSpendSection: {
    marginBottom: 24,
  },
  safeToSpendLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  safeToSpendLabel: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  safeToSpendAmount: {
    fontSize: 36,
    lineHeight: 46,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  safeToSpendSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  currentBalanceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 24,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  balanceCardLeft: {
    gap: 4,
    flex: 1,
  },
  currentBalanceLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  currentBalanceValue: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  balanceCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardGraphicCluster: {
    width: 60,
    height: 38,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  coinGoldBack: {
    position: 'absolute',
    left: 2,
    top: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F59E0B',
    borderWidth: 2,
    borderColor: '#FDE68A',
  },
  coinGoldFront: {
    position: 'absolute',
    left: 12,
    top: 12,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FBBF24',
    borderWidth: 2,
    borderColor: '#FEF3C7',
  },
  miniBlackCard: {
    position: 'absolute',
    right: 0,
    top: 2,
    width: 38,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#0F172A',
    padding: 3,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
    transform: [{ rotate: '-8deg' }],
  },
  miniCardChip: {
    width: 6,
    height: 5,
    borderRadius: 1.5,
    backgroundColor: '#F59E0B',
  },
  miniCardLine: {
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#475569',
  },
  arrowCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyContentArea: {
    paddingHorizontal: 22,
    paddingTop: 22,
  },
  sectionContainer: {
    marginBottom: 28,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  recentActivitySub: {
    fontSize: 12,
    fontWeight: '500',
  },
  budgetCarousel: {
    flexDirection: 'row',
    overflow: 'visible',
  },
  budgetDesktopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  emptyBudgetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
  },
  emptyBudgetText: {
    fontSize: 13,
    fontWeight: '600',
  },
  openListContainer: {
    gap: 4,
  },
  quickShortcutsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 20,
  },
  quickShortcutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  quickShortcutPillCompact: {
    flexBasis: '40%',
    flexGrow: 1,
    gap: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  quickShortcutIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickShortcutText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  budgetDesktopCard: {
    flex: 1,
    minWidth: 200,
    maxWidth: 260,
    marginRight: 0,
  },
  recentActivityDesktopCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
});
