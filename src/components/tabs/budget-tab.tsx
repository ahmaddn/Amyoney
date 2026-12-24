import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CategoryPickerModal } from '@/components/money/category-picker-modal';
import { DatePickerModal, formatDateValue } from '@/components/money/date-picker-modal';
import { EmptyState } from '@/components/money/empty-state';
import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/context/theme-context';
import { useMoneyData } from '@/hooks/use-money-data';
import { BudgetPeriodType, BudgetPlan, BudgetStatus, Category } from '@/types/money';
import { formatRupiah } from '@/utils/format';

const ACTIVE_BUDGET_KEY = '@amyoney_active_budget_id';

export function BudgetTab() {
  const { colors, currency } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;

  const {
    wallets,
    categories,
    transactions,
    budgetPlans,
    activeBudgetPlan,
    addBudgetPlan,
    updateBudgetPlan,
    deleteBudgetPlan,
    setActiveBudgetPlanId,
    addCategory,
  } = useMoneyData();

  // Tab Menu Halaman Pagu: 'active' (Anggaran Aktif) | 'history' (Riwayat) | 'report' (Laporan Selisih)
  const [activeSubTab, setActiveSubTab] = useState<'active' | 'history' | 'report'>('active');

  // Modal State untuk Buat / Edit Anggaran
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [planPeriodType, setPlanPeriodType] = useState<BudgetPeriodType>('monthly');
  const [planStartDate, setPlanStartDate] = useState('');
  const [planEndDate, setPlanEndDate] = useState('');
  const [planTotalBudget, setPlanTotalBudget] = useState('');
  const [planAllocations, setPlanAllocations] = useState<{ [catId: string]: string }>({});
  const [planModalError, setPlanModalError] = useState('');

  // DatePicker state untuk modal anggaran
  const [datePickerTarget, setDatePickerTarget] = useState<'start' | 'end' | null>(null);

  // Modal State untuk Tambah Kategori Baru & Edit Kategori Tertentu
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [categoryModalToEdit, setCategoryModalToEdit] = useState<Category | null>(null);
  const [categoryBudgetInput, setCategoryBudgetInput] = useState('');

  // Riwayat Plan yang dipilih untuk dilihat detailnya di modal
  const [selectedHistoryPlan, setSelectedHistoryPlan] = useState<BudgetPlan | null>(null);

  // Inisialisasi default anggaran jika belum ada sama sekali
  useEffect(() => {
    if (budgetPlans.length === 0) {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
      const start = `${year}-${month}-01`;
      const end = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      
      const initialPlan: BudgetPlan = {
        id: `plan_${Date.now()}`,
        name: `Anggaran ${now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`,
        periodType: 'monthly',
        totalBudget: 3000000,
        startDate: start,
        endDate: end,
        durationDays: lastDay,
        isActive: true,
        allocations: {},
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      addBudgetPlan(initialPlan);
    }
  }, [budgetPlans.length, addBudgetPlan]);

  // Tentukan status anggaran (active, completed, upcoming) berdasarkan tanggal
  const getBudgetStatus = (plan: BudgetPlan): BudgetStatus => {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (todayStr < plan.startDate) return 'upcoming';
    if (todayStr > plan.endDate) return 'completed';
    return 'active';
  };

  // Status visual badge
  const getStatusBadge = (status: BudgetStatus) => {
    switch (status) {
      case 'active':
        return { label: 'Aktif', bg: colors.brandPrimary, text: '#FFFFFF' };
      case 'completed':
        return { label: 'Selesai', bg: colors.backgroundSelected, text: colors.textSecondary };
      case 'upcoming':
        return { label: 'Belum Mulai', bg: colors.incomeBg, text: colors.income };
      case 'archived':
        return { label: 'Diarsipkan', bg: colors.backgroundSelected, text: colors.textSecondary };
    }
  };

  // Kalkulasi pengeluaran transaksi untuk suatu anggaran (hanya transaksi yang tanggalnya masuk ke rentang anggaran)
  const calculatePlanMetrics = (plan: BudgetPlan) => {
    const relevantExpenses = transactions.filter(
      (tx) => tx.type === 'expense' && tx.date >= plan.startDate && tx.date <= plan.endDate
    );

    const totalSpent = relevantExpenses.reduce((sum, tx) => sum + tx.amount, 0);
    const totalAllocated = Object.values(plan.allocations || {}).reduce((sum, val) => sum + val, 0);
    const remaining = plan.totalBudget - totalSpent;
    const percentUsed = plan.totalBudget > 0 ? (totalSpent / plan.totalBudget) * 100 : 0;

    // Rincian per kategori
    const categoryBreakdown = Object.entries(plan.allocations || {})
      .map(([catId, allocatedAmount]) => {
        const cat = categories.find((c) => c.id === catId);
        const spent = relevantExpenses
          .filter((tx) => tx.categoryId === catId)
          .reduce((sum, tx) => sum + tx.amount, 0);
        const catRemaining = allocatedAmount - spent;
        const catPercent = allocatedAmount > 0 ? (spent / allocatedAmount) * 100 : 0;
        return {
          catId,
          name: cat ? cat.name : 'Kategori Lain',
          icon: cat?.icon || 'pricetag-outline',
          color: cat?.color || colors.brandPrimary,
          allocated: allocatedAmount,
          spent,
          remaining: catRemaining,
          percentUsed: catPercent,
          isOver: spent > allocatedAmount,
        };
      })
      .filter((item) => item.allocated > 0) // Kategori yang punya alokasi saja
      .sort((a, b) => b.allocated - a.allocated); // Urutkan alokasi terbesar di atas

    return {
      relevantExpenses,
      totalSpent,
      totalAllocated,
      remaining,
      percentUsed,
      categoryBreakdown,
      isOver: remaining < 0,
      isCritical: remaining >= 0 && percentUsed >= 80,
    };
  };

  // Anggaran yang sedang aktif
  const currentPlan = activeBudgetPlan || budgetPlans[0] || null;
  const currentMetrics = currentPlan ? calculatePlanMetrics(currentPlan) : null;

  // Sisa hari dari anggaran aktif
  const daysRemainingInCurrent = useMemo(() => {
    if (!currentPlan) return 1;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(currentPlan.endDate);
    end.setHours(0, 0, 0, 0);
    const diffTime = end.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, diffDays);
  }, [currentPlan]);

  const dailySafeLimit = currentPlan && currentMetrics
    ? Math.round(Math.max(0, currentMetrics.remaining) / daysRemainingInCurrent)
    : 0;

  // Buka modal untuk membuat anggaran baru
  const handleOpenCreatePlan = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();

    setEditingPlanId(null);
    setPlanName(`Anggaran ${now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`);
    setPlanPeriodType('monthly');
    setPlanStartDate(`${year}-${month}-01`);
    setPlanEndDate(`${year}-${month}-${String(lastDay).padStart(2, '0')}`);
    setPlanTotalBudget('3000000');
    
    // Default alokasikan kategori pengeluaran
    const initialAlloc: { [k: string]: string } = {};
    categories
      .filter((c) => c.type === 'expense')
      .forEach((c) => {
        if (c.monthlyBudget > 0) {
          initialAlloc[c.id] = String(c.monthlyBudget);
        }
      });
    setPlanAllocations(initialAlloc);
    setPlanModalError('');
    setIsPlanModalOpen(true);
  };

  // Buka modal untuk mengedit anggaran yang sudah ada
  const handleOpenEditPlan = (plan: BudgetPlan) => {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setPlanPeriodType(plan.periodType);
    setPlanStartDate(plan.startDate);
    setPlanEndDate(plan.endDate);
    setPlanTotalBudget(String(plan.totalBudget));

    const allocsStr: { [k: string]: string } = {};
    Object.entries(plan.allocations || {}).forEach(([k, v]) => {
      allocsStr[k] = String(v);
    });
    setPlanAllocations(allocsStr);
    setPlanModalError('');
    setIsPlanModalOpen(true);
  };

  // Simpan pembuatan atau pembaruan anggaran
  const handleSavePlan = async () => {
    const total = parseInt(planTotalBudget.replace(/[^0-9]/g, ''), 10) || 0;
    if (!planName.trim()) {
      setPlanModalError('Nama anggaran tidak boleh kosong.');
      return;
    }
    if (total <= 0) {
      setPlanModalError('Total nominal anggaran harus lebih dari 0.');
      return;
    }
    if (!planStartDate || !planEndDate) {
      setPlanModalError('Tanggal mulai dan selesai harus diisi.');
      return;
    }
    if (planEndDate < planStartDate) {
      setPlanModalError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    const s = new Date(planStartDate);
    const e = new Date(planEndDate);
    const durationDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    const cleanAlloc: { [catId: string]: number } = {};
    Object.entries(planAllocations).forEach(([catId, valStr]) => {
      const val = parseInt(valStr.replace(/[^0-9]/g, ''), 10) || 0;
      if (val > 0) cleanAlloc[catId] = val;
    });

    const nowIso = new Date().toISOString();

    if (editingPlanId) {
      await updateBudgetPlan(editingPlanId, {
        name: planName.trim(),
        periodType: planPeriodType,
        totalBudget: total,
        startDate: planStartDate,
        endDate: planEndDate,
        durationDays,
        allocations: cleanAlloc,
      });
    } else {
      const newPlan: BudgetPlan = {
        id: `plan_${Date.now()}`,
        name: planName.trim(),
        periodType: planPeriodType,
        totalBudget: total,
        startDate: planStartDate,
        endDate: planEndDate,
        durationDays,
        isActive: true,
        allocations: cleanAlloc,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await addBudgetPlan(newPlan);
    }

    setIsPlanModalOpen(false);
  };

  // Hapus Anggaran
  const handleDeletePlan = (plan: BudgetPlan) => {
    Alert.alert(
      'Hapus Anggaran',
      `Apakah Anda yakin ingin menghapus "${plan.name}"? Riwayat transaksi transaksi Anda tetap aman dan tidak akan terhapus.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteBudgetPlan(plan.id);
            if (selectedHistoryPlan?.id === plan.id) {
              setSelectedHistoryPlan(null);
            }
          },
        },
      ]
    );
  };

  // Simpan pagu kategori individual langsung dari daftar kategori aktif
  const handleSaveSingleCategoryBudget = async () => {
    if (!categoryModalToEdit || !currentPlan) return;
    const amount = parseInt(categoryBudgetInput.replace(/[^0-9]/g, ''), 10) || 0;
    
    const updatedAllocations = {
      ...(currentPlan.allocations || {}),
      [categoryModalToEdit.id]: amount,
    };
    if (amount <= 0) {
      delete updatedAllocations[categoryModalToEdit.id];
    }

    await updateBudgetPlan(currentPlan.id, {
      allocations: updatedAllocations,
    });
    setCategoryModalToEdit(null);
  };

  // Shortcut opsi periode otomatis saat memilih tab periode
  const handleSelectPeriodType = (type: BudgetPeriodType) => {
    setPlanPeriodType(type);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    if (type === 'monthly') {
      const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
      setPlanStartDate(`${year}-${month}-01`);
      setPlanEndDate(`${year}-${month}-${String(lastDay).padStart(2, '0')}`);
    } else if (type === 'weekly') {
      const nextWeek = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);
      const nextY = nextWeek.getFullYear();
      const nextM = String(nextWeek.getMonth() + 1).padStart(2, '0');
      const nextD = String(nextWeek.getDate()).padStart(2, '0');
      setPlanStartDate(`${year}-${month}-${day}`);
      setPlanEndDate(`${nextY}-${nextM}-${nextD}`);
    }
  };

  const expenseCategories = categories.filter((c) => c.type === 'expense');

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
          {/* Top Bar: Title & Tombol Buat Anggaran Baru */}
          <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.topHeaderRow}>
            <View>
              <ThemedText style={[styles.screenTitle, { color: colors.text }]}>
                Pagu Anggaran
              </ThemedText>
              <ThemedText style={[styles.screenSubtitle, { color: colors.textSecondary }]}>
                Kelola target pengeluaran, alokasi kategori, dan riwayat periode
              </ThemedText>
            </View>

            <View style={styles.topBtnGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buat Anggaran Baru"
                style={[styles.createPlanBtn, { backgroundColor: colors.brandPrimary }]}
                onPress={handleOpenCreatePlan}
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <ThemedText style={styles.createPlanBtnText}>Buat Anggaran</ThemedText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tambah Kategori Belanja Baru"
                style={[styles.addCategoryBtn, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
                onPress={() => setIsAddCategoryModalOpen(true)}
              >
                <Ionicons name="pricetag-outline" size={15} color={colors.text} />
              </Pressable>
            </View>
          </Animated.View>

          {/* Sub Tab Navigation: [ Anggaran Aktif | Riwayat Anggaran | Laporan Selisih ] */}
          <Animated.View entering={FadeInDown.delay(60).duration(300).springify()} style={[styles.subTabNav, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
            <Pressable
              style={[styles.subTabBtn, activeSubTab === 'active' && { backgroundColor: colors.brandPrimary }]}
              onPress={() => setActiveSubTab('active')}
            >
              <ThemedText style={[styles.subTabBtnText, { color: activeSubTab === 'active' ? '#FFFFFF' : colors.textSecondary, fontWeight: activeSubTab === 'active' ? '700' : '500' }]}>
                Anggaran Aktif
              </ThemedText>
            </Pressable>

            <Pressable
              style={[styles.subTabBtn, activeSubTab === 'history' && { backgroundColor: colors.brandPrimary }]}
              onPress={() => setActiveSubTab('history')}
            >
              <ThemedText style={[styles.subTabBtnText, { color: activeSubTab === 'history' ? '#FFFFFF' : colors.textSecondary, fontWeight: activeSubTab === 'history' ? '700' : '500' }]}>
                Riwayat ({budgetPlans.length})
              </ThemedText>
            </Pressable>

            <Pressable
              style={[styles.subTabBtn, activeSubTab === 'report' && { backgroundColor: colors.brandPrimary }]}
              onPress={() => setActiveSubTab('report')}
            >
              <ThemedText style={[styles.subTabBtnText, { color: activeSubTab === 'report' ? '#FFFFFF' : colors.textSecondary, fontWeight: activeSubTab === 'report' ? '700' : '500' }]}>
                Laporan Selisih
              </ThemedText>
            </Pressable>
          </Animated.View>

          {/* KARTU RINGKASAN ANGGARAN AKTIF (Hanya tampil di tab 'active' dan 'report') */}
          {activeSubTab !== 'history' && currentPlan && currentMetrics && (
            <Animated.View
              entering={FadeInDown.delay(100).duration(320).springify()}
              style={[
                styles.overviewCard,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  shadowColor: '#000000',
                },
              ]}
            >
              <View style={styles.targetCardHeader}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={styles.planBadgeRow}>
                    <ThemedText style={[styles.metricLabel, { color: colors.textSecondary }]}>
                      {currentPlan.name.toUpperCase()}
                    </ThemedText>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusBadge(getBudgetStatus(currentPlan)).bg }]}>
                      <ThemedText style={[styles.statusBadgeText, { color: getStatusBadge(getBudgetStatus(currentPlan)).text }]}>
                        {getStatusBadge(getBudgetStatus(currentPlan)).label}
                      </ThemedText>
                    </View>
                  </View>

                  <ThemedText
                    style={[styles.mainTargetAmount, { color: colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {formatRupiah(currentPlan.totalBudget, currency)}
                  </ThemedText>

                  <ThemedText style={[styles.planDatesText, { color: colors.textSecondary }]}>
                    📅 {currentPlan.startDate} s/d {currentPlan.endDate} ({currentPlan.durationDays} Hari)
                  </ThemedText>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ubah Anggaran Ini"
                  style={[styles.editOverallBtn, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                  onPress={() => handleOpenEditPlan(currentPlan)}
                >
                  <Ionicons name="create-outline" size={14} color={colors.text} style={{ marginRight: 4 }} />
                  <ThemedText style={[styles.editOverallBtnText, { color: colors.text }]}>Ubah</ThemedText>
                </Pressable>
              </View>

              {/* Progress Alokasi Pagu */}
              <View style={[styles.allocProgressBarBg, { backgroundColor: colors.backgroundSelected }]}>
                <View
                  style={[
                    styles.allocProgressBarFill,
                    {
                      width: `${Math.min(100, Math.max(0, currentMetrics.percentUsed))}%`,
                      backgroundColor: currentMetrics.isOver
                        ? colors.expense
                        : currentMetrics.isCritical
                        ? '#EAB308'
                        : colors.brandPrimary,
                    },
                  ]}
                />
              </View>

              <View style={styles.allocSummaryRow}>
                <ThemedText
                  style={[styles.allocSummaryVal, { color: colors.textSecondary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  Terpakai <ThemedText style={{ color: currentMetrics.isOver ? colors.expense : colors.text, fontWeight: '700' }}>{formatRupiah(currentMetrics.totalSpent, currency)}</ThemedText> ({Math.round(currentMetrics.percentUsed)}%)
                </ThemedText>

                <ThemedText
                  style={[
                    styles.allocSummaryVal,
                    {
                      color: currentMetrics.isOver ? colors.expense : colors.brandPrimary,
                      fontWeight: '700',
                    },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {currentMetrics.isOver
                    ? `Minus ${formatRupiah(Math.abs(currentMetrics.remaining), currency)}`
                    : `Sisa Aman ${formatRupiah(dailySafeLimit, currency)}/hari`}
                </ThemedText>
              </View>
            </Animated.View>
          )}
        </View>
      </LinearGradient>

      {/* 2. AREA KONTEN UTAMA */}
      <View style={[styles.bodyContentArea, styles.responsiveContainer]}>
        {/* ============================================================== */}
        {/* SUBTAB 1: ANGGARAN AKTIF (Daftar Kategori yang Dialokasikan) */}
        {/* ============================================================== */}
        {activeSubTab === 'active' && (
          <Animated.View entering={FadeInDown.duration(280)}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
                  Kategori Terdaftar ({currentMetrics ? currentMetrics.categoryBreakdown.length : 0})
                </ThemedText>
                <ThemedText style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                  Hanya kategori yang memiliki pagu aktif ditampilkan di atas
                </ThemedText>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Atur Alokasi Kategori"
                style={[styles.manageCatBtn, { borderColor: colors.border }]}
                onPress={() => currentPlan && handleOpenEditPlan(currentPlan)}
              >
                <Ionicons name="options-outline" size={14} color={colors.brandPrimary} style={{ marginRight: 4 }} />
                <ThemedText style={[styles.manageCatBtnText, { color: colors.brandPrimary }]}>
                  Atur Alokasi
                </ThemedText>
              </Pressable>
            </View>

            {/* List Kategori Terpilih */}
            {currentMetrics && currentMetrics.categoryBreakdown.length > 0 ? (
              <View style={[styles.categoryListContainer, isDesktop && styles.categoryGridDesktop]}>
                {currentMetrics.categoryBreakdown.map((item) => (
                  <Pressable
                    key={item.catId}
                    accessibilityRole="button"
                    accessibilityLabel={`Ubah pagu ${item.name}`}
                    style={[
                      styles.unifiedCategoryCard,
                      isDesktop && styles.unifiedCategoryCardDesktop,
                      { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                    ]}
                    onPress={() => {
                      const cat = categories.find((c) => c.id === item.catId);
                      if (cat) {
                        setCategoryModalToEdit(cat);
                        setCategoryBudgetInput(String(item.allocated));
                      }
                    }}
                  >
                    <View style={styles.unifiedCardHeader}>
                      <View style={styles.unifiedCategoryInfo}>
                        <View style={[styles.catIconCircle, { backgroundColor: `${item.color}20` }]}>
                          <Ionicons name={item.icon as any} size={18} color={item.color} />
                        </View>
                        <View style={{ flex: 1, paddingRight: 6 }}>
                          <ThemedText style={[styles.unifiedCatName, { color: colors.text }]} numberOfLines={1}>
                            {item.name}
                          </ThemedText>
                          <ThemedText style={[styles.unifiedCatBudgetSub, { color: colors.textSecondary }]}>
                            {formatRupiah(item.spent, currency)} / {formatRupiah(item.allocated, currency)}
                          </ThemedText>
                        </View>
                      </View>

                      <View style={styles.cardRightActionRow}>
                        <ThemedText
                          style={[
                            styles.unifiedPercentText,
                            { color: item.isOver ? colors.expense : item.percentUsed >= 80 ? '#EAB308' : colors.brandPrimary },
                          ]}
                        >
                          {Math.round(item.percentUsed)}%
                        </ThemedText>
                        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} style={{ marginLeft: 4 }} />
                      </View>
                    </View>

                    {/* Progress Bar */}
                    <View style={styles.unifiedProgressSection}>
                      <View style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
                        <View
                          style={[
                            styles.fill,
                            {
                              width: `${Math.min(item.percentUsed, 100)}%`,
                              backgroundColor: item.isOver ? colors.expense : item.percentUsed >= 80 ? '#EAB308' : colors.brandPrimary,
                            },
                          ]}
                        />
                      </View>

                      <View style={styles.unifiedCardFooter}>
                        <ThemedText style={[styles.unifiedStatusText, { color: item.isOver ? colors.expense : colors.textSecondary }]}>
                          {item.isOver ? `Minus ${formatRupiah(Math.abs(item.remaining), currency)}` : `Sisa ${formatRupiah(item.remaining, currency)}`}
                        </ThemedText>
                        <ThemedText style={[styles.unifiedStatusText, { color: colors.textSecondary }]}>
                          {currentPlan ? Math.round((item.allocated / currentPlan.totalBudget) * 100) : 0}% pagu
                        </ThemedText>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : (
              <EmptyState
                title="Belum Ada Kategori Dialokasikan"
                description="Tekan tombol 'Atur Alokasi' atau 'Buat Anggaran' untuk membagi nominal pagu ke pos belanja Anda."
              />
            )}
          </Animated.View>
        )}

        {/* ============================================================== */}
        {/* SUBTAB 2: RIWAYAT PAGU ANGGARAN */}
        {/* ============================================================== */}
        {activeSubTab === 'history' && (
          <Animated.View entering={FadeInDown.duration(280)}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
                  Daftar Seluruh Anggaran
                </ThemedText>
                <ThemedText style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                  Pilih anggaran untuk melihat rincian historis atau mengaktifkannya
                </ThemedText>
              </View>
            </View>

            <View style={{ gap: 12 }}>
              {budgetPlans.map((plan) => {
                const metrics = calculatePlanMetrics(plan);
                const status = getBudgetStatus(plan);
                const badge = getStatusBadge(status);
                const isCurrentActive = plan.id === currentPlan?.id;

                return (
                  <Pressable
                    key={plan.id}
                    accessibilityRole="button"
                    style={[
                      styles.historyCard,
                      {
                        backgroundColor: colors.backgroundElement,
                        borderColor: isCurrentActive ? colors.brandPrimary : colors.border,
                        borderWidth: isCurrentActive ? 2 : 1,
                      },
                    ]}
                    onPress={() => setSelectedHistoryPlan(plan)}
                  >
                    <View style={styles.historyCardHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          <ThemedText style={[styles.historyPlanName, { color: colors.text }]}>
                            {plan.name}
                          </ThemedText>
                          {isCurrentActive && (
                            <View style={[styles.activePillTag, { backgroundColor: colors.brandPrimary }]}>
                              <ThemedText style={styles.activePillTagText}>Aktif</ThemedText>
                            </View>
                          )}
                        </View>
                        <ThemedText style={[styles.historyPlanDates, { color: colors.textSecondary }]}>
                          {plan.startDate} s/d {plan.endDate} · {plan.durationDays} Hari ({plan.periodType === 'monthly' ? 'Bulanan' : plan.periodType === 'weekly' ? 'Mingguan' : 'Kustom'})
                        </ThemedText>
                      </View>

                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <ThemedText style={[styles.statusBadgeText, { color: badge.text }]}>
                          {badge.label}
                        </ThemedText>
                      </View>
                    </View>

                    {/* Progress Bar Mini */}
                    <View style={[styles.track, { backgroundColor: colors.backgroundSelected, marginVertical: 8 }]}>
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${Math.min(metrics.percentUsed, 100)}%`,
                            backgroundColor: metrics.isOver ? colors.expense : colors.brandPrimary,
                          },
                        ]}
                      />
                    </View>

                    {/* Footer Info Angka */}
                    <View style={styles.historyCardFooter}>
                      <ThemedText style={[styles.historyFooterVal, { color: colors.text }]}>
                        Pagu: <ThemedText style={{ fontWeight: '700' }}>{formatRupiah(plan.totalBudget, currency)}</ThemedText>
                      </ThemedText>
                      <ThemedText style={[styles.historyFooterVal, { color: metrics.isOver ? colors.expense : colors.textSecondary }]}>
                        Keluar: {formatRupiah(metrics.totalSpent, currency)}
                      </ThemedText>
                      <ThemedText style={[styles.historyFooterVal, { color: metrics.isOver ? colors.expense : colors.income, fontWeight: '700' }]}>
                        {metrics.isOver ? `Minus ${formatRupiah(Math.abs(metrics.remaining), currency)}` : `Sisa ${formatRupiah(metrics.remaining, currency)}`}
                      </ThemedText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>
        )}

        {/* ============================================================== */}
        {/* SUBTAB 3: LAPORAN SELISIH ANGGARAN (Lebih vs Kurang) */}
        {/* ============================================================== */}
        {activeSubTab === 'report' && currentPlan && currentMetrics && (
          <Animated.View entering={FadeInDown.duration(280)}>
            <View style={styles.sectionHeaderRow}>
              <View>
                <ThemedText style={[styles.sectionTitle, { color: colors.text }]}>
                  Laporan Selisih Pagu
                </ThemedText>
                <ThemedText style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                  Analisis perbandingan pagu vs pengeluaran aktual periode {currentPlan.name}
                </ThemedText>
              </View>
            </View>

            {/* Metric Banner Card Laporan */}
            <View
              style={[
                styles.reportSummaryBanner,
                {
                  backgroundColor: currentMetrics.isOver
                    ? colors.expenseBg
                    : currentMetrics.isCritical
                    ? '#FEF08A'
                    : colors.incomeBg,
                  borderColor: currentMetrics.isOver
                    ? colors.expense
                    : currentMetrics.isCritical
                    ? '#EAB308'
                    : colors.income,
                },
              ]}
            >
              <View style={styles.reportSummaryIconBox}>
                <Ionicons
                  name={currentMetrics.isOver ? 'alert-circle' : currentMetrics.isCritical ? 'warning' : 'checkmark-circle'}
                  size={32}
                  color={currentMetrics.isOver ? colors.expense : currentMetrics.isCritical ? '#CA8A04' : colors.income}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={[styles.reportSummaryStatusTitle, { color: currentMetrics.isOver ? colors.expense : colors.text }]}>
                  {currentMetrics.isOver
                    ? 'Pengeluaran Melebihi Pagu (Minus)'
                    : currentMetrics.isCritical
                    ? 'Pagu Hampir Habis (Siaga)'
                    : 'Pagu Masih Tersedia (Aman)'}
                </ThemedText>
                <ThemedText style={[styles.reportSummaryStatusDesc, { color: colors.textSecondary }]}>
                  {currentMetrics.isOver
                    ? `Total pengeluaran telah melampaui pagu sebesar ${formatRupiah(Math.abs(currentMetrics.remaining), currency)}.`
                    : `Sisa dana anggaran Anda sebesar ${formatRupiah(currentMetrics.remaining, currency)} (${Math.round(100 - currentMetrics.percentUsed)}% tersisa).`}
                </ThemedText>
              </View>
            </View>

            {/* Grid 4 Metrik Laporan */}
            <View style={styles.reportMetricsGrid}>
              <View style={[styles.reportMetricBox, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.reportMetricLabel, { color: colors.textSecondary }]}>Total Pagu</ThemedText>
                <ThemedText style={[styles.reportMetricNum, { color: colors.text }]}>
                  {formatRupiah(currentPlan.totalBudget, currency)}
                </ThemedText>
              </View>

              <View style={[styles.reportMetricBox, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.reportMetricLabel, { color: colors.textSecondary }]}>Pengeluaran</ThemedText>
                <ThemedText style={[styles.reportMetricNum, { color: colors.expense }]}>
                  {formatRupiah(currentMetrics.totalSpent, currency)}
                </ThemedText>
              </View>

              <View style={[styles.reportMetricBox, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.reportMetricLabel, { color: colors.textSecondary }]}>Sisa / Selisih</ThemedText>
                <ThemedText
                  style={[
                    styles.reportMetricNum,
                    { color: currentMetrics.isOver ? colors.expense : colors.income },
                  ]}
                >
                  {currentMetrics.isOver ? `-${formatRupiah(Math.abs(currentMetrics.remaining), currency)}` : `+${formatRupiah(currentMetrics.remaining, currency)}`}
                </ThemedText>
              </View>

              <View style={[styles.reportMetricBox, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
                <ThemedText style={[styles.reportMetricLabel, { color: colors.textSecondary }]}>Rasio Pakai</ThemedText>
                <ThemedText
                  style={[
                    styles.reportMetricNum,
                    { color: currentMetrics.isOver ? colors.expense : colors.brandPrimary },
                  ]}
                >
                  {Math.round(currentMetrics.percentUsed)}%
                </ThemedText>
              </View>
            </View>

            {/* Tabel Selisih Per Kategori */}
            <ThemedText style={[styles.sectionTitle, { color: colors.text, marginTop: 16, marginBottom: 8 }]}>
              Selisih Pagu Per Kategori Belanja
            </ThemedText>

            <View style={[styles.reportTableCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              {currentMetrics.categoryBreakdown.map((item, idx) => (
                <View
                  key={item.catId}
                  style={[
                    styles.reportTableRow,
                    idx < currentMetrics.categoryBreakdown.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1.2 }}>
                    <View style={[styles.catIconCircleMini, { backgroundColor: `${item.color}20` }]}>
                      <Ionicons name={item.icon as any} size={14} color={item.color} />
                    </View>
                    <ThemedText style={[styles.tableCatName, { color: colors.text }]} numberOfLines={1}>
                      {item.name}
                    </ThemedText>
                  </View>

                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <ThemedText style={[styles.tableNum, { color: colors.textSecondary }]}>
                      {formatRupiah(item.spent, currency)}
                    </ThemedText>
                    <ThemedText style={{ fontSize: 10, color: colors.textSecondary }}>
                      Pagu: {formatRupiah(item.allocated, currency)}
                    </ThemedText>
                  </View>

                  <View style={{ flex: 1.1, alignItems: 'flex-end' }}>
                    <ThemedText
                      style={[
                        styles.tableDiffNum,
                        { color: item.isOver ? colors.expense : colors.income },
                      ]}
                    >
                      {item.isOver ? `-${formatRupiah(Math.abs(item.remaining), currency)}` : `+${formatRupiah(item.remaining, currency)}`}
                    </ThemedText>
                    <ThemedText style={{ fontSize: 10, color: item.isOver ? colors.expense : colors.textSecondary }}>
                      {Math.round(item.percentUsed)}% dipakai
                    </ThemedText>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        )}
      </View>

      {/* ============================================================== */}
      {/* MODAL 1: BUAT / EDIT ANGGARAN FLEKSIBEL (PERIOD & ALLOCATION) */}
      {/* ============================================================== */}
      <Modal visible={isPlanModalOpen} transparent={true} animationType="slide">
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.backdropPressable} onPress={() => setIsPlanModalOpen(false)} />
          <View style={[styles.bottomSheetContainer, { backgroundColor: colors.backgroundElement, paddingBottom: Math.max(16, insets.bottom + 10) }]}>
            <View style={styles.sheetHandleBar}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.modalHeaderRow}>
              <View>
                <ThemedText style={[styles.modalTitle, { color: colors.text }]}>
                  {editingPlanId ? 'Edit Anggaran' : 'Buat Anggaran Baru'}
                </ThemedText>
                <ThemedText style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                  Tentukan nama, rentang periode, dan alokasi kategori
                </ThemedText>
              </View>
              <Pressable onPress={() => setIsPlanModalOpen(false)} style={styles.closeIconBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
              {/* Nama Anggaran */}
              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Nama Anggaran</ThemedText>
              <TextInput
                style={[styles.modalInput, { color: colors.text, backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                placeholder="Contoh: Anggaran Liburan, Anggaran Proyek, dll"
                placeholderTextColor={colors.textSecondary}
                value={planName}
                onChangeText={setPlanName}
              />

              {/* Total Pagu */}
              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Total Nominal Anggaran (Rp)</ThemedText>
              <TextInput
                style={[styles.modalInput, { color: colors.text, backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                keyboardType="numeric"
                placeholder="Contoh: 5000000"
                placeholderTextColor={colors.textSecondary}
                value={planTotalBudget}
                onChangeText={setPlanTotalBudget}
              />

              {/* Pilihan Periode: Bulanan vs Mingguan vs Kustom */}
              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Tipe Periode Waktu</ThemedText>
              <View style={[styles.inputModeWrapper, { backgroundColor: colors.backgroundSelected, borderColor: colors.border, marginBottom: 12 }]}>
                {(['monthly', 'weekly', 'custom'] as BudgetPeriodType[]).map((pType) => (
                  <Pressable
                    key={pType}
                    style={[styles.modeBtn, planPeriodType === pType && { backgroundColor: colors.backgroundElement }]}
                    onPress={() => handleSelectPeriodType(pType)}
                  >
                    <ThemedText
                      style={[
                        styles.modeBtnText,
                        {
                          color: planPeriodType === pType ? colors.brandPrimary : colors.textSecondary,
                          fontWeight: planPeriodType === pType ? '700' : '500',
                        },
                      ]}
                    >
                      {pType === 'monthly' ? 'Bulanan' : pType === 'weekly' ? 'Mingguan' : 'Kustom'}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>

              {/* Rentang Tanggal Mulai dan Selesai */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Mulai</ThemedText>
                  <Pressable
                    style={[styles.dateField, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                    onPress={() => setDatePickerTarget('start')}
                  >
                    <ThemedText style={[styles.dateFieldText, { color: colors.text }]}>
                      {planStartDate ? formatDateValue(planStartDate) : 'Pilih'}
                    </ThemedText>
                    <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={{ flex: 1 }}>
                  <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Selesai</ThemedText>
                  <Pressable
                    style={[styles.dateField, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                    onPress={() => setDatePickerTarget('end')}
                  >
                    <ThemedText style={[styles.dateFieldText, { color: colors.text }]}>
                      {planEndDate ? formatDateValue(planEndDate) : 'Pilih'}
                    </ThemedText>
                    <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
                  </Pressable>
                </View>
              </View>

              {/* Alokasi Kategori Belanja */}
              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 8 }]}>
                Alokasi Pagu Kategori (Opsional, kosongkan jika tidak dibatasi)
              </ThemedText>

              <View style={{ gap: 8, marginBottom: 16 }}>
                {expenseCategories.map((c) => (
                  <View key={c.id} style={[styles.catAllocRow, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <View style={[styles.catIconCircleMini, { backgroundColor: `${c.color || colors.brandPrimary}20` }]}>
                        <Ionicons name={(c.icon || 'pricetag-outline') as any} size={14} color={c.color || colors.brandPrimary} />
                      </View>
                      <ThemedText style={[styles.tableCatName, { color: colors.text }]} numberOfLines={1}>
                        {c.name}
                      </ThemedText>
                    </View>

                    <TextInput
                      style={[styles.catAllocInput, { color: colors.text, backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={colors.textSecondary}
                      value={planAllocations[c.id] || ''}
                      onChangeText={(val) => {
                        setPlanAllocations((prev) => ({ ...prev, [c.id]: val }));
                      }}
                    />
                  </View>
                ))}
              </View>

              {planModalError ? (
                <ThemedText style={{ color: colors.expense, fontSize: 12, marginBottom: 10 }}>
                  ⚠️ {planModalError}
                </ThemedText>
              ) : null}
            </ScrollView>

            {/* Footer Aksi */}
            <View style={[styles.stickyFooter, { borderTopColor: colors.border }]}>
              <Pressable style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setIsPlanModalOpen(false)}>
                <ThemedText style={[styles.btnText, { color: colors.text }]}>Batal</ThemedText>
              </Pressable>
              <Pressable style={[styles.saveBtn, { backgroundColor: colors.brandPrimary }]} onPress={handleSavePlan}>
                <ThemedText style={[styles.btnText, { color: '#FFFFFF' }]}>
                  {editingPlanId ? 'Simpan Perubahan' : 'Buat Anggaran'}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================== */}
      {/* MODAL 2: DETAIL RIWAYAT ANGGARAN (Lihat Rincian / Aktifkan) */}
      {/* ============================================================== */}
      <Modal visible={Boolean(selectedHistoryPlan)} transparent={true} animationType="slide">
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.backdropPressable} onPress={() => setSelectedHistoryPlan(null)} />
          {selectedHistoryPlan && (
            <View style={[styles.bottomSheetContainer, { backgroundColor: colors.backgroundElement, paddingBottom: Math.max(16, insets.bottom + 10) }]}>
              <View style={styles.sheetHandleBar}>
                <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
              </View>

              <View style={styles.modalHeaderRow}>
                <View style={{ flex: 1 }}>
                  <ThemedText style={[styles.modalTitle, { color: colors.text }]}>
                    {selectedHistoryPlan.name}
                  </ThemedText>
                  <ThemedText style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                    Periode: {selectedHistoryPlan.startDate} s/d {selectedHistoryPlan.endDate}
                  </ThemedText>
                </View>
                <Pressable onPress={() => setSelectedHistoryPlan(null)} style={styles.closeIconBtn}>
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </Pressable>
              </View>

              <ScrollView style={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
                {(() => {
                  const m = calculatePlanMetrics(selectedHistoryPlan);
                  return (
                    <View style={{ gap: 12 }}>
                      <View style={[styles.reportMetricBox, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
                        <ThemedText style={{ fontSize: 12, color: colors.textSecondary }}>Total Pagu</ThemedText>
                        <ThemedText style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>
                          {formatRupiah(selectedHistoryPlan.totalBudget, currency)}
                        </ThemedText>
                        <ThemedText style={{ fontSize: 12, color: m.isOver ? colors.expense : colors.income, marginTop: 4 }}>
                          Pengeluaran: {formatRupiah(m.totalSpent, currency)} ({Math.round(m.percentUsed)}%) · {m.isOver ? 'Minus' : 'Sisa'}: {formatRupiah(Math.abs(m.remaining), currency)}
                        </ThemedText>
                      </View>

                      <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                        Alokasi Kategori ({m.categoryBreakdown.length})
                      </ThemedText>

                      {m.categoryBreakdown.map((c) => (
                        <View key={c.catId} style={[styles.reportTableRow, { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                          <ThemedText style={{ flex: 1, fontWeight: '600', color: colors.text }}>{c.name}</ThemedText>
                          <ThemedText style={{ color: colors.textSecondary, fontSize: 12 }}>
                            {formatRupiah(c.spent, currency)} / {formatRupiah(c.allocated, currency)}
                          </ThemedText>
                        </View>
                      ))}
                    </View>
                  );
                })()}
              </ScrollView>

              <View style={[styles.stickyFooter, { borderTopColor: colors.border, gap: 8 }]}>
                <Pressable
                  style={[styles.cancelBtn, { borderColor: colors.expense, flex: 0.8 }]}
                  onPress={() => handleDeletePlan(selectedHistoryPlan)}
                >
                  <ThemedText style={[styles.btnText, { color: colors.expense }]}>Hapus</ThemedText>
                </Pressable>

                {!selectedHistoryPlan.isActive && (
                  <Pressable
                    style={[styles.saveBtn, { backgroundColor: colors.brandPrimary, flex: 1.2 }]}
                    onPress={async () => {
                      await setActiveBudgetPlanId(selectedHistoryPlan.id);
                      setSelectedHistoryPlan(null);
                      setActiveSubTab('active');
                    }}
                  >
                    <ThemedText style={[styles.btnText, { color: '#FFFFFF' }]}>Jadikan Aktif</ThemedText>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* ============================================================== */}
      {/* MODAL 3: UBAH PAGU KATEGORI TUNGGAL LANGSUNG DARI LIST */}
      {/* ============================================================== */}
      <Modal visible={Boolean(categoryModalToEdit)} transparent={true} animationType="slide">
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.backdropPressable} onPress={() => setCategoryModalToEdit(null)} />
          <View style={[styles.bottomSheetContainer, { backgroundColor: colors.backgroundElement, paddingBottom: Math.max(16, insets.bottom + 10) }]}>
            <View style={styles.sheetHandleBar}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.modalHeaderRow}>
              <View>
                <ThemedText style={[styles.modalTitle, { color: colors.text }]}>
                  Atur Pagu: {categoryModalToEdit?.name}
                </ThemedText>
                <ThemedText style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                  Anggaran: {currentPlan?.name}
                </ThemedText>
              </View>
              <Pressable onPress={() => setCategoryModalToEdit(null)} style={styles.closeIconBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={{ padding: 16 }}>
              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Batas Pagu (Rp)</ThemedText>
              <TextInput
                style={[styles.modalInput, { color: colors.text, backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                keyboardType="numeric"
                placeholder="0 (Tidak dibatasi)"
                placeholderTextColor={colors.textSecondary}
                value={categoryBudgetInput}
                onChangeText={setCategoryBudgetInput}
              />
            </View>

            <View style={[styles.stickyFooter, { borderTopColor: colors.border }]}>
              <Pressable style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setCategoryModalToEdit(null)}>
                <ThemedText style={[styles.btnText, { color: colors.text }]}>Batal</ThemedText>
              </Pressable>
              <Pressable style={[styles.saveBtn, { backgroundColor: colors.brandPrimary }]} onPress={handleSaveSingleCategoryBudget}>
                <ThemedText style={[styles.btnText, { color: '#FFFFFF' }]}>Simpan Pagu</ThemedText>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* DatePicker Modals */}
      <DatePickerModal
        visible={datePickerTarget === 'start'}
        title="Pilih Tanggal Mulai"
        value={planStartDate || new Date().toISOString().slice(0, 10)}
        onClose={() => setDatePickerTarget(null)}
        onSelect={(date: string) => {
          setPlanStartDate(date);
          setDatePickerTarget(null);
        }}
      />
      <DatePickerModal
        visible={datePickerTarget === 'end'}
        title="Pilih Tanggal Selesai"
        value={planEndDate || planStartDate || new Date().toISOString().slice(0, 10)}
        onClose={() => setDatePickerTarget(null)}
        onSelect={(date: string) => {
          setPlanEndDate(date);
          setDatePickerTarget(null);
        }}
      />

      {/* Modal Tambah Kategori Baru */}
      <CategoryPickerModal
        visible={isAddCategoryModalOpen}
        type="expense"
        categories={categories}
        onClose={() => setIsAddCategoryModalOpen(false)}
        onSelectCategory={() => setIsAddCategoryModalOpen(false)}
        onAddCategory={async (newCat) => {
          await addCategory({ ...newCat, monthlyBudget: 0 });
          setIsAddCategoryModalOpen(false);
        }}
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
  heroHeaderArea: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
  },
  bodyContentArea: {
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    flexWrap: 'wrap',
    gap: 12,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  screenSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  topBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 4,
  },
  createPlanBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  addCategoryBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabNav: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    marginBottom: 16,
    gap: 4,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabBtnText: {
    fontSize: 12,
  },
  overviewCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  targetCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  planBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  mainTargetAmount: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  planDatesText: {
    fontSize: 11,
    marginTop: 4,
  },
  editOverallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  editOverallBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  allocProgressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 10,
  },
  allocProgressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  allocSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  allocSummaryVal: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  manageCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  manageCatBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  categoryListContainer: {
    gap: 12,
  },
  categoryGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  unifiedCategoryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  unifiedCategoryCardDesktop: {
    width: '48.8%',
    minWidth: 320,
  },
  unifiedCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unifiedCategoryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 6,
  },
  catIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIconCircleMini: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unifiedCatName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  unifiedCatBudgetSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  cardRightActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  unifiedPercentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  unifiedProgressSection: {
    marginTop: 10,
    paddingTop: 8,
  },
  track: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  unifiedCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unifiedStatusText: {
    fontSize: 11,
  },
  historyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  historyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  historyPlanName: {
    fontSize: 15,
    fontWeight: '700',
  },
  activePillTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  activePillTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  historyPlanDates: {
    fontSize: 11,
  },
  historyCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    flexWrap: 'wrap',
    gap: 8,
  },
  historyFooterVal: {
    fontSize: 12,
  },
  reportSummaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  reportSummaryIconBox: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportSummaryStatusTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  reportSummaryStatusDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  reportMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  reportMetricBox: {
    flex: 1,
    minWidth: '45%',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  reportMetricLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  reportMetricNum: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  reportTableCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  reportTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  tableCatName: {
    fontSize: 13,
    fontWeight: '600',
  },
  tableNum: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  tableDiffNum: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  backdropPressable: {
    ...StyleSheet.absoluteFill,
  },
  bottomSheetContainer: {
    width: '100%',
    maxHeight: '90%',
    maxWidth: Platform.OS === 'web' ? 540 : undefined,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
  },
  sheetHandleBar: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeIconBtn: {
    padding: 4,
  },
  modalScrollBody: {
    paddingHorizontal: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  modalInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    marginBottom: 12,
  },
  inputModeWrapper: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnText: {
    fontSize: 12,
  },
  dateField: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  dateFieldText: {
    fontSize: 13,
  },
  catAllocRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  catAllocInput: {
    width: 100,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
    textAlign: 'right',
  },
  stickyFooter: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1.5,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
