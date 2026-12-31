import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/context/theme-context';
import { useAppUpdate } from '@/context/update-context';

interface UpdateBannerProps {
  /** Sembunyikan saat pengguna sedang di formulir, modal, atau aktivitas penting lain. */
  hidden?: boolean;
}

export function UpdateBanner({ hidden = false }: UpdateBannerProps) {
  const { colors } = useAppTheme();
  const {
    updateAvailable,
    updateReady,
    isDownloading,
    downloadProgress,
    isCriticalActivity,
    dismissUpdate,
    reloadAndApply,
  } = useAppUpdate();
  const [isApplying, setIsApplying] = useState(false);

  if (!updateAvailable || hidden) return null;

  const progressPercent =
    typeof downloadProgress === 'number' && downloadProgress > 0
      ? Math.round(Math.min(1, Math.max(0, downloadProgress)) * 100)
      : null;

  const handleUpdateNow = async () => {
    if (isApplying || isCriticalActivity) return;
    setIsApplying(true);
    const reloaded = await reloadAndApply();
    if (!reloaded) {
      setIsApplying(false);
    }
  };

  return (
    <View pointerEvents="box-none" style={styles.wrapper}>
      <Animated.View
        entering={FadeInDown.duration(260)}
        exiting={FadeOutDown.duration(200)}
        style={[
          styles.card,
          {
            backgroundColor: colors.backgroundElement,
            borderColor: colors.border,
            shadowColor: '#000000',
          },
        ]}
      >
        <View style={styles.topRow}>
          <View style={[styles.iconCircle, { backgroundColor: colors.backgroundSelected }]}>
            <Ionicons name="sparkles-outline" size={18} color={colors.brandPrimary} />
          </View>
          <View style={styles.textColumn}>
            <ThemedText style={[styles.title, { color: colors.text }]}>
              {updateReady ? 'Pembaruan Siap Dipasang' : 'Pembaruan Baru Tersedia'}
            </ThemedText>
            <ThemedText style={[styles.message, { color: colors.textSecondary }]}>
              {updateReady
                ? 'Versi terbaru Amyoney sudah terunduh. Pasang sekarang atau lanjutkan dulu.'
                : isDownloading
                  ? `Versi terbaru Amyoney sedang diunduh di latar belakang${progressPercent !== null ? ` (${progressPercent}%)` : ''}.`
                  : 'Versi terbaru Amyoney tersedia dan segera diunduh.'}
            </ThemedText>
          </View>
        </View>

        <View style={styles.buttonRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nanti Saja"
            style={[styles.button, styles.laterBtn, { borderColor: colors.border, backgroundColor: colors.backgroundSelected }]}
            onPress={dismissUpdate}
            disabled={isApplying}
          >
            <ThemedText style={[styles.laterText, { color: colors.text }]}>Nanti</ThemedText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={updateReady ? 'Pasang Pembaruan Sekarang' : 'Mengunduh Pembaruan'}
            style={[styles.button, styles.updateBtn, { backgroundColor: colors.brandPrimary, opacity: isCriticalActivity || !updateReady ? 0.6 : 1 }]}
            onPress={handleUpdateNow}
            disabled={!updateReady || isApplying || isCriticalActivity}
          >
            {isApplying || !updateReady ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <ThemedText style={styles.updateText}>Pasang Sekarang</ThemedText>
            )}
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 92,
    zIndex: 1000,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    elevation: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  textColumn: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  message: {
    fontSize: 12,
    lineHeight: 17,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  button: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterBtn: {
    borderWidth: 1,
  },
  laterText: {
    fontSize: 13,
    fontWeight: '600',
  },
  updateBtn: {},
  updateText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
