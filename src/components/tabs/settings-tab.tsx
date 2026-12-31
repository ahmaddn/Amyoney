import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { ThemedText } from '@/components/themed-text';
import { PalettePresets, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { notificationService } from '@/services/notification-service';
import { syncLocalToFirebase } from '@/services/sync';
import { CurrencyCode, SUPPORTED_CURRENCIES } from '@/utils/format';
import AuthScreen from '@/app/auth';
import { APP_PATCH_NOTES, PatchNotesModal } from '@/components/settings/patch-notes-modal';
import * as Updates from 'expo-updates';
import { Ionicons } from '@expo/vector-icons';
import { hapticService } from '@/services/haptic-service';
import { audioService } from '@/services/audio-service';

interface SettingsTabProps {
  onClose?: () => void;
}

// Versi mengikuti entri terbaru di Patch Notes, jadi otomatis berubah setiap ada pembaruan.
const LATEST_APP_VERSION = APP_PATCH_NOTES[0]?.version ?? '1.0.0';

function getUpdateChannelLabel() {
  const channel = Updates.channel;
  if (channel) {
    return `EAS ${channel.charAt(0).toUpperCase()}${channel.slice(1)}`;
  }
  return Platform.OS === 'web' ? 'Web' : 'Development';
}

export function SettingsTab({ onClose }: SettingsTabProps = {}) {
  const { user, isGuest, signOut } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768 && !onClose;
  const {
    themeMode,
    resolvedTheme,
    colorPreset,
    currency,
    colors,
    setThemeMode,
    setColorPreset,
    setCurrency,
  } = useAppTheme();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isPatchNotesOpen, setIsPatchNotesOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hapticFeedback, setHapticFeedback] = useState(true);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifStatusMessage, setNotifStatusMessage] = useState<string | null>(null);

  // Inisialisasi status getaran
  useEffect(() => {
    hapticService.init().then(() => {
      setHapticFeedback(hapticService.isEnabled());
    });
  }, []);

  // Muat status toggle notifikasi tersimpan saat layar dibuka
  useEffect(() => {
    let isMounted = true;
    const loadNotificationState = async () => {
      try {
        const savedNotifPref = await AsyncStorage.getItem('@amyoney_notif_enabled');
        const hasPermission = await notificationService.checkPermissions();
        if (isMounted) {
          if (savedNotifPref === 'true' && hasPermission) {
            setNotifEnabled(true);
          } else if (savedNotifPref === 'true' && !hasPermission) {
            // Pengguna sebelumnya on tapi permission belum aktif
            setNotifEnabled(false);
            await AsyncStorage.setItem('@amyoney_notif_enabled', 'false');
          } else {
            setNotifEnabled(false);
          }
        }
      } catch {
        // Fallback
      }
    };
    loadNotificationState();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleNotification = async (enabled: boolean) => {
    if (enabled) {
      const granted = await notificationService.requestPermissions();
      if (granted) {
        setNotifEnabled(true);
        await AsyncStorage.setItem('@amyoney_notif_enabled', 'true');
        await notificationService.scheduleDailyReminder(20, 0);
        await notificationService.sendLocalNotification(
          'Notifikasi Diaktifkan',
          'Amyoney siap mengingatkan pencatatan keuangan harian Anda.'
        );
        setNotifStatusMessage('Notifikasi aktif: Pengingat malam (20:00) & konfirmasi transaksi.');
      } else {
        setNotifEnabled(false);
        await AsyncStorage.setItem('@amyoney_notif_enabled', 'false');
        setNotifStatusMessage('Izin notifikasi ditolak oleh sistem');
      }
    } else {
      setNotifEnabled(false);
      await AsyncStorage.setItem('@amyoney_notif_enabled', 'false');
      await notificationService.cancelReminders();
      setNotifStatusMessage('Notifikasi dinonaktifkan');
    }
    setTimeout(() => setNotifStatusMessage(null), 4000);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncStatus('Menyinkronkan data...');
    const res = await syncLocalToFirebase(user?.uid);
    setSyncStatus(res.message);
    setIsSyncing(false);
    setTimeout(() => setSyncStatus(null), 5000);
  };

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      signOut();
    } else {
      Alert.alert('Keluar dari Akun', 'Apakah Anda yakin ingin keluar dari akun Amyoney?', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: () => signOut() },
      ]);
    }
  };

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
          <Animated.View entering={FadeInDown.duration(300).springify()} style={styles.headerRow}>
            <View style={{ flex: 1, paddingVertical: 4 }}>
              <ThemedText style={[styles.screenTitle, { color: colors.text }]}>
                Pengaturan
              </ThemedText>
            </View>
            {onClose && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup Pengaturan"
                style={[styles.closeModalBtn, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                onPress={onClose}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            )}
          </Animated.View>

          {/* Profil Pengguna (Tampil di hero hanya jika mobile, di desktop masuk ke kolom kiri) */}
          {!isDesktop && (
            <Animated.View
              entering={FadeInDown.delay(100).duration(350).springify()}
              style={[
                styles.card,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  shadowColor: '#000000',
                  marginBottom: 0,
                },
              ]}
            >
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>PROFIL PENGGUNA</ThemedText>
              <View style={styles.profileRow}>
                <View style={[styles.avatar, { backgroundColor: colors.brandPrimary }]}>
                  <ThemedText style={styles.avatarText}>
                    {user?.email ? user.email.charAt(0).toUpperCase() : 'G'}
                  </ThemedText>
                </View>
                <View style={styles.profileInfo}>
                  <ThemedText style={[styles.profileEmail, { color: colors.text }]}>
                    {user ? user.email : 'Mode Tamu (Lokal)'}
                  </ThemedText>
                  <ThemedText style={[styles.profileStatus, { color: user ? colors.income : colors.textSecondary }]}>
                    {user ? 'Terhubung ke Cloud Firestore' : 'Penyimpanan lokal SQLite'}
                  </ThemedText>
                </View>
              </View>

              {user ? (
                <Pressable
                  accessibilityRole="button"
                  style={[styles.actionBtn, { backgroundColor: colors.expenseBg, borderColor: colors.expense, marginTop: 14 }]}
                  onPress={handleSignOut}
                >
                  <ThemedText style={[styles.actionBtnText, { color: colors.expense }]}>
                    Keluar dari Akun
                  </ThemedText>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  style={[styles.actionBtn, { backgroundColor: colors.brandPrimary, marginTop: 14 }]}
                  onPress={() => setIsAuthModalOpen(true)}
                >
                  <ThemedText style={[styles.actionBtnText, { color: '#FFFFFF' }]}>
                    Masuk atau Buat Akun
                  </ThemedText>
                </Pressable>
              )}
            </Animated.View>
          )}
        </View>
      </LinearGradient>

      {/* Konten Pengaturan: 2 Kolom Responsif di Desktop, 1 Kolom di Mobile */}
      <View style={[styles.bodyContentArea, styles.responsiveContainer]}>
        <View style={[styles.settingsLayout, isDesktop && styles.settingsLayoutDesktop]}>
          
          {/* KOLOM KIRI (Profil, Sinkronisasi, Status & Versi) */}
          <View style={[styles.settingsCol, isDesktop && styles.settingsColLeft]}>
            {/* Profil Pengguna di Desktop */}
            {isDesktop && (
              <Animated.View
                entering={FadeInDown.delay(80).duration(350).springify()}
                style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
              >
                <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>PROFIL PENGGUNA</ThemedText>
                <View style={styles.profileRow}>
                  <View style={[styles.avatar, { backgroundColor: colors.brandPrimary }]}>
                    <ThemedText style={styles.avatarText}>
                      {user?.email ? user.email.charAt(0).toUpperCase() : 'G'}
                    </ThemedText>
                  </View>
                  <View style={styles.profileInfo}>
                    <ThemedText style={[styles.profileEmail, { color: colors.text }]}>
                      {user ? user.email : 'Mode Tamu (Lokal)'}
                    </ThemedText>
                    <ThemedText style={[styles.profileStatus, { color: user ? colors.income : colors.textSecondary }]}>
                      {user ? 'Terhubung ke Cloud Firestore' : 'Penyimpanan lokal SQLite'}
                    </ThemedText>
                  </View>
                </View>

                {user ? (
                  <Pressable
                    accessibilityRole="button"
                    style={[styles.actionBtn, { backgroundColor: colors.expenseBg, borderColor: colors.expense, marginTop: 14 }]}
                    onPress={handleSignOut}
                  >
                    <ThemedText style={[styles.actionBtnText, { color: colors.expense }]}>
                      Keluar dari Akun
                    </ThemedText>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    style={[styles.actionBtn, { backgroundColor: colors.brandPrimary, marginTop: 14 }]}
                    onPress={() => setIsAuthModalOpen(true)}
                  >
                    <ThemedText style={[styles.actionBtnText, { color: '#FFFFFF' }]}>
                      Masuk atau Buat Akun
                    </ThemedText>
                  </Pressable>
                )}
              </Animated.View>
            )}

            {/* Sinkronisasi Cloud */}
            <Animated.View entering={FadeInDown.delay(120).duration(350).springify()} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>SINKRONISASI CLOUD</ThemedText>

              <Pressable
                accessibilityRole="button"
                style={[styles.outlineBtn, { borderColor: colors.border }]}
                onPress={handleSync}
                disabled={isSyncing}
              >
                <Ionicons name="cloud-upload-outline" size={16} color={colors.text} style={{ marginRight: 6 }} />
                <ThemedText style={[styles.outlineBtnText, { color: colors.text }]}>
                  {isSyncing ? 'Sedang Menyinkronkan...' : 'Sinkronkan Sekarang'}
                </ThemedText>
              </Pressable>

              {syncStatus && (
                <ThemedText style={[styles.syncStatusText, { color: colors.brandPrimary }]}>
                  {syncStatus}
                </ThemedText>
              )}
            </Animated.View>

            {/* Status Sesi & Versi Aplikasi */}
            <Animated.View entering={FadeInDown.delay(160).duration(350).springify()} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>TENTANG APLIKASI</ThemedText>
              
              <View style={styles.infoRow}>
                <ThemedText style={[styles.infoLabel, { color: colors.textSecondary }]}>Status Sesi</ThemedText>
                <ThemedText style={[styles.infoValue, { color: user ? colors.income : colors.textSecondary }]}>
                  {user ? 'Akun Terdaftar (Cloud)' : isGuest ? 'Tamu (Lokal)' : 'Belum Masuk'}
                </ThemedText>
              </View>

              <View style={styles.infoRow}>
                <ThemedText style={[styles.infoLabel, { color: colors.textSecondary }]}>Versi Aplikasi</ThemedText>
                <ThemedText style={[styles.infoValue, { color: colors.text }]}>
                  {LATEST_APP_VERSION} ({getUpdateChannelLabel()})
                </ThemedText>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buka Catatan Pembaruan"
                style={[styles.patchNoteBtn, { borderColor: colors.border }]}
                onPress={() => setIsPatchNotesOpen(true)}
              >
                <Ionicons name="document-text-outline" size={15} color={colors.brandPrimary} style={{ marginRight: 6 }} />
                <ThemedText style={[styles.patchNoteBtnText, { color: colors.brandPrimary }]}>
                  Lihat Catatan Pembaruan (Patch Notes)
                </ThemedText>
              </Pressable>
            </Animated.View>
          </View>

          {/* KOLOM KANAN (Tema & Tampilan, Aksen, Kurs, Notifikasi) */}
          <View style={[styles.settingsCol, isDesktop && styles.settingsColRight]}>
            {/* Tema & Warna Aksen */}
            <Animated.View entering={FadeInDown.delay(140).duration(350).springify()} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>TEMA & TAMPILAN</ThemedText>

              <View style={[styles.themeSelectorRow, isDesktop && { maxWidth: 320 }]}>
                {(['system', 'light', 'dark'] as const).map((mode) => {
                  const isSelected = themeMode === mode;
                  const labels = { system: 'Sistem', light: 'Terang', dark: 'Gelap' };
                  return (
                    <Pressable
                      key={mode}
                      accessibilityRole="button"
                      accessibilityLabel={`Pilih tema ${labels[mode]}`}
                      style={[
                        styles.themeOptionBtn,
                        {
                          backgroundColor: isSelected ? colors.brandPrimary : colors.backgroundSelected,
                          borderColor: isSelected ? colors.brandPrimary : colors.border,
                        },
                      ]}
                      onPress={() => setThemeMode(mode)}
                    >
                      <ThemedText
                        style={[
                          styles.themeOptionText,
                          {
                            color: isSelected ? '#FFFFFF' : colors.text,
                            fontWeight: isSelected ? '700' : '500',
                          },
                        ]}
                      >
                        {labels[mode]}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              <ThemedText style={[styles.activeThemeHint, { color: colors.textSecondary }]}>
                Tema aktif saat ini: {resolvedTheme === 'dark' ? 'Mode Gelap' : 'Mode Terang'}
              </ThemedText>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              {/* Pilihan Palet Warna Aksen */}
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>WARNA AKSEN UTAMA</ThemedText>
              <View style={styles.presetGrid}>
                {(Object.keys(PalettePresets) as (keyof typeof PalettePresets)[]).map((key) => {
                  const p = PalettePresets[key];
                  const isSelected = colorPreset === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      accessibilityLabel={`Pilih warna ${p.name}`}
                      style={[
                        styles.presetBtn,
                        width < 480 ? styles.presetBtnCompact : null,
                        {
                          backgroundColor: isSelected ? colors.backgroundElement : colors.backgroundSelected,
                          borderColor: isSelected ? colors.brandPrimary : colors.border,
                          borderWidth: isSelected ? 2 : 1,
                        },
                      ]}
                      onPress={() => setColorPreset(key)}
                    >
                      <View style={[styles.colorCircle, { backgroundColor: p.lightPrimary }]} />
                      <ThemedText
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                        style={[styles.presetName, { color: colors.text, fontWeight: isSelected ? '700' : '500' }]}
                      >
                        {p.name}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              {Platform.OS !== 'web' && (
                <ThemedText style={[styles.activeThemeHint, { color: colors.textSecondary }]}>
                  Ikon aplikasi di layar utama ikut warna aksen ini dan berganti setelah aplikasi ditutup.
                </ThemedText>
              )}

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              {/* Pilihan Mata Uang / Kurs */}
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>MATA UANG & KONVERSI KURS</ThemedText>
              <View style={styles.currencyRow}>
                {(Object.keys(SUPPORTED_CURRENCIES) as CurrencyCode[]).map((code) => {
                  const c = SUPPORTED_CURRENCIES[code];
                  const isSelected = currency === code;
                  return (
                    <Pressable
                      key={code}
                      accessibilityRole="button"
                      accessibilityLabel={`Pilih mata uang ${c.name}`}
                      style={[
                        styles.currencyBtn,
                        {
                          backgroundColor: isSelected ? colors.brandPrimary : colors.backgroundSelected,
                          borderColor: isSelected ? colors.brandPrimary : colors.border,
                        },
                      ]}
                      onPress={() => setCurrency(code)}
                    >
                      <ThemedText style={[styles.currencyBtnText, { color: isSelected ? '#FFFFFF' : colors.text, fontWeight: isSelected ? '700' : '500' }]}>
                        {c.symbol} {c.code}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </Animated.View>

            {/* Notifikasi & Respon */}
            <Animated.View entering={FadeInDown.delay(180).duration(350).springify()} style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>NOTIFIKASI & RESPON</ThemedText>
              
              {/* Notifikasi Pengingat */}
              <View style={styles.preferenceRow}>
                <View style={styles.prefTextCol}>
                  <ThemedText style={[styles.prefTitle, { color: colors.text }]}>Pengingat Malam (20:00)</ThemedText>
                </View>
                <Switch
                  value={notifEnabled}
                  onValueChange={handleToggleNotification}
                  trackColor={{ false: colors.border, true: colors.brandPrimary }}
                />
              </View>

              {notifStatusMessage && (
                <ThemedText style={[styles.notifStatusText, { color: colors.brandPrimary }]}>
                  {notifStatusMessage}
                </ThemedText>
              )}

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              {/* Getaran Respon (Haptic & Vibration) */}
              <View style={styles.preferenceRow}>
                <View style={styles.prefTextCol}>
                  <ThemedText style={[styles.prefTitle, { color: colors.text }]}>Respon Getar Tombol</ThemedText>
                </View>
                <Switch
                  value={hapticFeedback}
                  onValueChange={(val) => {
                    setHapticFeedback(val);
                    hapticService.setEnabled(val);
                    if (val) hapticService.light();
                  }}
                  trackColor={{ false: colors.border, true: colors.brandPrimary }}
                />
              </View>

              {/* Tombol Uji Coba Getaran Langsung */}
              {hapticFeedback && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Uji Coba Getar Ringan"
                    style={[
                      styles.testVibrateBtn,
                      { backgroundColor: colors.backgroundSelected, borderColor: colors.border },
                    ]}
                    onPress={() => hapticService.light()}
                  >
                    <Ionicons name="finger-print-outline" size={14} color={colors.brandPrimary} />
                    <ThemedText style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                      Tes Ketukan
                    </ThemedText>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Uji Coba Getar Sukses"
                    style={[
                      styles.testVibrateBtn,
                      { backgroundColor: colors.backgroundSelected, borderColor: colors.border },
                    ]}
                    onPress={() => {
                      hapticService.success();
                      audioService.playSuccessSound();
                    }}
                  >
                    <Ionicons name="checkmark-circle-outline" size={14} color={colors.income} />
                    <ThemedText style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                      Tes Sukses
                    </ThemedText>
                  </Pressable>
                </View>
              )}
            </Animated.View>
          </View>
        </View>
      </View>

      {/* Modal Auth */}
      <Modal visible={isAuthModalOpen} animationType="slide">
        <AuthScreen onDismiss={() => setIsAuthModalOpen(false)} />
      </Modal>

      {/* Modal Patch Notes */}
      <PatchNotesModal visible={isPatchNotesOpen} onClose={() => setIsPatchNotesOpen(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 110,
  },
  responsiveContainer: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
  },
  settingsLayout: {
    width: '100%',
  },
  settingsLayoutDesktop: {
    flexDirection: 'row',
    gap: 24,
    alignItems: 'flex-start',
  },
  settingsCol: {
    width: '100%',
  },
  settingsColLeft: {
    flex: 1,
    minWidth: 320,
  },
  settingsColRight: {
    flex: 1.25,
    minWidth: 360,
  },
  heroHeaderArea: {
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 28,
  },
  bodyContentArea: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subText: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  closeModalBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#F7F8F5',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
  },
  profileEmail: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  profileStatus: {
    fontSize: 12,
  },
  actionBtn: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  settingDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  themeSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  themeOptionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeOptionText: {
    fontSize: 13,
  },
  activeThemeHint: {
    fontSize: 12,
    marginBottom: 6,
  },
  outlineBtn: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  syncStatusText: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  preferenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  prefTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  prefTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  prefDesc: {
    fontSize: 12,
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  infoLabel: {
    fontSize: 13,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  presetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  presetBtnCompact: {
    flexBasis: '40%',
    flexGrow: 1,
    gap: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  colorCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  presetName: {
    fontSize: 12,
    flexShrink: 1,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  currencyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  currencyBtnText: {
    fontSize: 12,
  },
  notifStatusText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 8,
  },
  patchNoteBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  patchNoteBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  testVibrateBtn: {
    flex: 1,
    minWidth: 140,
    maxWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
});
