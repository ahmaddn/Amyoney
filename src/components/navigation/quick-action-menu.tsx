import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/theme-context';
import { ThemedText } from '../themed-text';

interface QuickActionMenuProps {
  visible: boolean;
  onClose: () => void;
  onSelectAction: (action: 'expense' | 'income' | 'transfer' | 'category' | 'scan') => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const MOTION_MS = 160;

export function QuickActionMenu({ visible, onClose, onSelectAction }: QuickActionMenuProps) {
  const { colors, resolvedTheme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 12);

  // Keep the modal mounted until the closing transition finishes.
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const closeScale = useSharedValue(1);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const timer = setTimeout(() => setMounted(false), MOTION_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    progress.value = withTiming(visible ? 1 : 0, {
      duration: MOTION_MS,
      easing: Easing.out(Easing.quad),
    });
  }, [visible, progress]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 10 }],
  }));
  const closeButtonStyle = useAnimatedStyle(() => ({ transform: [{ scale: closeScale.value }] }));

  if (!mounted) return null;

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      {/* Scrim Overlay Lembut Mengabur */}
      <Animated.View
        style={[
          styles.backdrop,
          scrimStyle,
          { backgroundColor: resolvedTheme === 'dark' ? 'rgba(0, 0, 0, 0.75)' : 'rgba(15, 23, 42, 0.4)' },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      {/* Speed Dial Floating Action Items Persis Kippo */}
      <View style={[styles.sheetContainer, { paddingBottom: bottomPadding + 8 }]} pointerEvents="box-none">
        <Animated.View style={[styles.actionsList, panelStyle]}>
          {/* Row 1: Pindai Struk & Transfer Dompet */}
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pindai Struk Foto"
              style={[
                styles.actionPillHalf,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  shadowColor: '#000000',
                },
              ]}
              onPress={() => {
                onClose();
                onSelectAction('scan');
              }}
            >
              <Ionicons name="camera-outline" size={16} color={colors.brandAccent} />
              <ThemedText style={[styles.actionLabel, { color: colors.text }]}>Pindai Struk</ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Transfer Antar Dompet"
              style={[
                styles.actionPillHalf,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  shadowColor: '#000000',
                },
              ]}
              onPress={() => {
                onClose();
                onSelectAction('transfer');
              }}
            >
              <Ionicons name="swap-horizontal" size={16} color={colors.textSecondary} />
              <ThemedText style={[styles.actionLabel, { color: colors.text }]}>Transfer Dompet</ThemedText>
            </Pressable>
          </View>

          {/* Row 2: Catat Pemasukan & Catat Pengeluaran */}
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Catat Pemasukan"
              style={[
                styles.actionPillHalf,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  shadowColor: '#000000',
                },
              ]}
              onPress={() => {
                onClose();
                onSelectAction('income');
              }}
            >
              <Ionicons name="arrow-down-outline" size={16} color={colors.income} />
              <ThemedText style={[styles.actionLabel, { color: colors.text }]}>Pemasukan</ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Catat Pengeluaran"
              style={[
                styles.actionPillHalf,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  shadowColor: '#000000',
                },
              ]}
              onPress={() => {
                onClose();
                onSelectAction('expense');
              }}
            >
              <Ionicons name="arrow-up-outline" size={16} color={colors.expense} />
              <ThemedText style={[styles.actionLabel, { color: colors.text }]}>Pengeluaran</ThemedText>
            </Pressable>
          </View>

          {/* Close Floating Squircle: Berubah dari (+) menjadi (✕) dengan bentuk squircle persis tab bar Kippo */}
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Tutup menu aksi"
            style={[styles.closeSquirclePressable, closeButtonStyle]}
            onPressIn={() => {
              closeScale.value = withTiming(0.96, { duration: 120 });
            }}
            onPressOut={() => {
              closeScale.value = withTiming(1, { duration: 120 });
            }}
            onPress={onClose}
          >
            <LinearGradient
              colors={[colors.brandAccent, colors.brandPrimary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={styles.closeSquircleGradient}
            >
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </LinearGradient>
          </AnimatedPressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  actionsList: {
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    paddingHorizontal: 24,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    justifyContent: 'center',
  },
  actionPillWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: 30,
    borderWidth: 1,
    minWidth: 200,
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  actionPillHalf: {
    flex: 1,
    maxWidth: 165,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 30,
    borderWidth: 1,
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  closeSquirclePressable: {
    marginTop: 8,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  closeSquircleGradient: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
