import { AddTransactionModal } from '@/components/money/add-transaction-modal';
import { GuestLockModal } from '@/components/money/guest-lock-modal';
import { OnlineSyncPromptModal } from '@/components/money/online-sync-prompt-modal';
import { CustomTabBar, TabKey } from '@/components/navigation/custom-tab-bar';
import { QuickActionMenu } from '@/components/navigation/quick-action-menu';
import { APP_PATCH_NOTES, PatchNotesModal } from '@/components/settings/patch-notes-modal';
import { BudgetTab } from '@/components/tabs/budget-tab';
import { OverviewTab } from '@/components/tabs/overview-tab';
import { SavingsDebtsTab } from '@/components/tabs/savings-debts-tab';
import { SettingsTab } from '@/components/tabs/settings-tab';
import { StatsTab } from '@/components/tabs/stats-tab';
import { TransactionsTab } from '@/components/tabs/transactions-tab';
import { UpdateBanner } from '@/components/update-banner';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { useAppUpdate } from '@/context/update-context';
import { useMoneyData } from '@/hooks/use-money-data';
import { syncLocalToFirebase } from '@/services/sync';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AuthScreen from './auth';

const LAST_SEEN_PATCH_VERSION_KEY = '@amyoney_last_seen_patch_version';

export default function MainApp() {
  const { colors, resolvedTheme } = useAppTheme();

  const { user, isGuest, loading: authLoading, exitGuestMode } = useAuth();
  const { wallets, categories, addTransaction, addCategory } = useMoneyData();
  const { beginCriticalActivity, isCriticalActivity } = useAppUpdate();

  const [activeTab, setActiveTab] = useState<TabKey>('index');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);
  const [defaultAddType, setDefaultAddType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [isAutoScanRequested, setIsAutoScanRequested] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [lockedFeatureName, setLockedFeatureName] = useState<string | null>(null);
  const [showOnlineSyncPrompt, setShowOnlineSyncPrompt] = useState(false);
  const [isSyncingFromPrompt, setIsSyncingFromPrompt] = useState(false);
  const [showNewUpdateModal, setShowNewUpdateModal] = useState(false);

  // Deteksi pembaruan versi baru: Otomatis tampilkan modal patch notes saat ada versi baru
  useEffect(() => {
    if (authLoading) return;
    if (!user && !isGuest) return;

    let isMounted = true;

    const checkNewVersion = async () => {
      try {
        const latestVersion = APP_PATCH_NOTES[0]?.version;
        if (!latestVersion) return;

        const lastSeen = await AsyncStorage.getItem(LAST_SEEN_PATCH_VERSION_KEY);
        if (lastSeen !== latestVersion && isMounted) {
          // Berikan jeda kecil agar screen index selesai me-render sebelum memunculkan modal
          setTimeout(() => {
            if (isMounted) {
              setShowNewUpdateModal(true);
            }
          }, 350);
        }
      } catch {
        // Fallback jika storage gagal diakses
      }
    };

    checkNewVersion();

    return () => {
      isMounted = false;
    };
  }, [user, isGuest, authLoading]);

  // Deteksi transisi dari offline ke online
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => {
        // Tampilkan modal perintah sync jika pengguna bukan tamu atau memiliki akun
        if (user && !isGuest) {
          setShowOnlineSyncPrompt(true);
        }
      };

      window.addEventListener('online', handleOnline);
      return () => {
        window.removeEventListener('online', handleOnline);
      };
    }
  }, [user, isGuest]);

  const handleExecutePromptSync = async () => {
    setIsSyncingFromPrompt(true);
    await syncLocalToFirebase();
    setIsSyncingFromPrompt(false);
    setShowOnlineSyncPrompt(false);
  };

  // 1. Jika masih memeriksa auth, biarkan splash screen menutupi
  if (authLoading) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  // 2. Auth Gate: Jika belum login dan bukan tamu, tampilkan layar Login
  if (!user && !isGuest) {
    return <AuthScreen />;
  }

  // Judul halaman untuk universal header
  const getPageTitle = (tab: TabKey) => {
    switch (tab) {
      case 'transactions':
        return 'Riwayat Transaksi';
      case 'savings':
        return 'Tabungan & Hutang';
      case 'stats':
        return 'Statistik Finansial';
      case 'budget':
        return 'Pagu Anggaran';
      case 'settings':
        return 'Pengaturan';
      default:
        return 'Amyoney';
    }
  };

  // 3. User sudah login atau masuk sebagai tamu: Tampilkan Dashboard utama
  return (
    <View style={[styles.outerWrapper, { backgroundColor: colors.background }]}>
      <SafeAreaView
        edges={['top']}
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            borderColor: resolvedTheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
          },
        ]}
      >
        {/* Konten Tab Aktif */}
        <View style={styles.contentArea}>
          {activeTab === 'index' && (
            <OverviewTab
              onOpenAddModal={(type, autoScan) => {
                if (type) setDefaultAddType(type);
                setIsAutoScanRequested(Boolean(autoScan));
                setIsAddModalOpen(true);
              }}
              onOpenAuth={() => setActiveTab('settings')}
              onOpenSettings={() => setActiveTab('settings')}
              onOpenBudget={() => {
                if (isGuest) {
                  setLockedFeatureName('Pagu Anggaran Bulanan');
                  return;
                }
                setActiveTab('budget');
              }}
              onOpenStats={() => {
                if (isGuest) {
                  setLockedFeatureName('Statistik & Analisis Keuangan');
                  return;
                }
                setActiveTab('stats');
              }}
              onOpenSavings={() => {
                if (isGuest) {
                  setLockedFeatureName('Tabungan & Buku Hutang');
                  return;
                }
                setActiveTab('savings');
              }}
              onOpenTransactions={() => setActiveTab('transactions')}
              onRequireAuth={(name) => setLockedFeatureName(name)}
            />
          )}
          {activeTab === 'transactions' && <TransactionsTab />}
          {activeTab === 'savings' && <SavingsDebtsTab />}
          {activeTab === 'stats' && <StatsTab />}
          {activeTab === 'budget' && <BudgetTab />}
          {activeTab === 'settings' && <SettingsTab />}
        </View>

        {/* Persistent Bottom Navigation Bar */}
        <CustomTabBar
          currentTab={activeTab}
          onSelectTab={(tab) => {
            if (isGuest && (tab === 'stats' || tab === 'budget' || tab === 'savings')) {
              const name =
                tab === 'stats'
                  ? 'Statistik & Analisis Keuangan'
                  : tab === 'savings'
                    ? 'Tabungan & Buku Hutang'
                    : 'Pagu Anggaran Bulanan';
              setLockedFeatureName(name);
              return;
            }
            setActiveTab(tab);
          }}
          onPressAdd={() => setIsQuickActionOpen(true)}
        />

        {/* Speed Dial Menu Aksi Cepat Melayang (ala Kippo) */}
        <QuickActionMenu
          visible={isQuickActionOpen}
          onClose={() => setIsQuickActionOpen(false)}
          onSelectAction={(action) => {
            if (action === 'category') {
              setActiveTab('budget');
            } else if (action === 'scan') {
              setDefaultAddType('expense');
              setIsAutoScanRequested(true);
              setIsAddModalOpen(true);
            } else {
              setDefaultAddType(action);
              setIsAutoScanRequested(false);
              setIsAddModalOpen(true);
            }
          }}
        />

        {/* Bottom Sheet Modal Catat Transaksi */}
        <AddTransactionModal
          visible={isAddModalOpen}
          initialType={defaultAddType}
          autoScan={isAutoScanRequested}
          wallets={wallets}
          categories={categories}
          onClose={() => {
            setIsAddModalOpen(false);
            setIsAutoScanRequested(false);
          }}
          onRequireAuth={(name) => setLockedFeatureName(name)}
          onAddCategory={async (newCat) => {
            await addCategory({
              ...newCat,
              monthlyBudget: 0,
            });
          }}
          onSubmit={async (data) => {
            // Tandai aktivitas penting agar pembaruan tidak memuat ulang aplikasi
            // saat transaksi sedang disimpan.
            const release = beginCriticalActivity();
            try {
              await addTransaction({
                id: `tx_${Date.now()}`,
                ...data,
              });
            } finally {
              release();
            }
          }}
        />

        {/* Dialog Proteksi Fitur Khusus Tamu */}
        <GuestLockModal
          visible={Boolean(lockedFeatureName)}
          featureName={lockedFeatureName || ''}
          onClose={() => setLockedFeatureName(null)}
          onLogin={() => {
            setLockedFeatureName(null);
            exitGuestMode();
          }}
        />

        {/* Modal Perintah Sync Otomatis Saat Kembali Online */}
        <OnlineSyncPromptModal
          visible={showOnlineSyncPrompt}
          isSyncing={isSyncingFromPrompt}
          onClose={() => setShowOnlineSyncPrompt(false)}
          onSync={handleExecutePromptSync}
        />

        {/* Modal Pengaturan Universal (Bisa dibuka dari halaman manapun) */}
        <Modal
          visible={isSettingsModalOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setIsSettingsModalOpen(false)}
        >
          <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center' }}>
            <SafeAreaView
              edges={['top', 'bottom']}
              style={{
                flex: 1,
                width: '100%',
                maxWidth: Platform.OS === 'web' ? 640 : undefined,
                backgroundColor: colors.background,
                borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
                borderRightWidth: Platform.OS === 'web' ? 1 : 0,
                borderColor: resolvedTheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
              }}
            >
              <SettingsTab onClose={() => setIsSettingsModalOpen(false)} />
            </SafeAreaView>
          </View>
        </Modal>

        {/* Modal Otomatis: Tampil saat ada pembaruan fitur / versi baru */}
        <PatchNotesModal
          visible={showNewUpdateModal}
          onClose={async () => {
            setShowNewUpdateModal(false);
            const latestVersion = APP_PATCH_NOTES[0]?.version;
            if (latestVersion) {
              await AsyncStorage.setItem(LAST_SEEN_PATCH_VERSION_KEY, latestVersion);
            }
          }}
        />

        {/* Notifikasi pembaruan OTA yang tidak memblokir aktivitas pengguna */}
        <UpdateBanner
          hidden={
            isAddModalOpen ||
            isQuickActionOpen ||
            isSettingsModalOpen ||
            Boolean(lockedFeatureName) ||
            showOnlineSyncPrompt ||
            showNewUpdateModal ||
            isCriticalActivity
          }
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  container: {
    flex: 1,
    width: '100%',
  },
  contentArea: {
    flex: 1,
    width: '100%',
  },
  universalTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  universalPageTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  universalSettingsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
