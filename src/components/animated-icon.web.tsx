import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { getPresetIcon } from '@/constants/brand-icons';
import { useAppTheme } from '@/context/theme-context';

interface AnimatedSplashOverlayProps {
  ready?: boolean;
}

export function AnimatedSplashOverlay({ ready = true }: AnimatedSplashOverlayProps) {
  const { colorPreset, colors, isThemeLoaded } = useAppTheme();
  const [visible, setVisible] = useState(true);
  const [opacity, setOpacity] = useState(1);

  // Penutup warna dari root HTML (`+html.tsx`) dilepas setelah tema pilihan
  // pengguna selesai dimuat dan splash bertema ini sudah tergambar, supaya tidak
  // ada kedipan warna tema bawaan. Batas waktu menjaga kalau penyimpanan gagal.
  useEffect(() => {
    if (!isThemeLoaded) return;

    const frame = requestAnimationFrame(() => {
      document.getElementById('amyoney-boot-splash')?.remove();
    });
    return () => cancelAnimationFrame(frame);
  }, [isThemeLoaded]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      document.getElementById('amyoney-boot-splash')?.remove();
    }, 1500);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!ready) return;

    // Tunggu 500ms agar splash screen dinikmati pengguna secara elegan
    const timer = setTimeout(() => {
      setOpacity(0);
      const hideTimer = setTimeout(() => setVisible(false), 400);
      return () => clearTimeout(hideTimer);
    }, 500);

    return () => clearTimeout(timer);
  }, [ready]);

  if (!visible) return null;

  const activeIcon = getPresetIcon(colorPreset);

  return (
    <View style={[styles.splashOverlay, { opacity, backgroundColor: colors.heroBg }]}>
      <LinearGradient
        colors={colors.headerGradient}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.gradientContainer, { backgroundColor: colors.heroBg }]}
      >
        <View style={styles.brandContainer}>
          <Image
            source={activeIcon}
            style={styles.splashLogo}
            resizeMode="contain"
            fadeDuration={0}
          />
          <Text style={[styles.brandTitle, { color: colors.text }]}>
            amyoney<Text style={{ color: colors.brandAccent }}>.</Text>
          </Text>
          <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
            Personal Money & Budget
          </Text>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999999,
    transitionProperty: 'opacity',
    transitionDuration: '400ms',
  } as any,
  gradientContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 88,
    height: 88,
    borderRadius: 26,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
  },
  brandTitle: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1,
  },
  brandSubtitle: {
    fontSize: 13,
    marginTop: 6,
    letterSpacing: 0.5,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});
