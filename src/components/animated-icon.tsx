import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { scheduleOnRN } from 'react-native-worklets';

import { getPresetIcon } from '@/constants/brand-icons';
import { useAppTheme } from '@/context/theme-context';

const DURATION = 500;

interface AnimatedSplashOverlayProps {
  ready?: boolean;
}

export function AnimatedSplashOverlay({ ready = true }: AnimatedSplashOverlayProps) {
  const { colorPreset, colors, isThemeLoaded } = useAppTheme();
  const [animate, setAnimate] = useState(false);
  const [visible, setVisible] = useState(true);
  const [overlayLaidOut, setOverlayLaidOut] = useState(false);

  // Samakan warna root window dengan heroBg tema aktif, supaya tidak ada layar
  // putih/hitam di sela splash native dan overlay saat tema berganti.
  useEffect(() => {
    if (colors?.heroBg && Platform.OS !== 'web') {
      SystemUI.setBackgroundColorAsync(colors.heroBg).catch(() => {});
    }
  }, [colors?.heroBg]);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      // Fade bawaan splash native iOS agar peralihan ke overlay bertema tidak menghentak
      SplashScreen.setOptions({ fade: true, duration: 200 });
    }
  }, []);

  useEffect(() => {
    // Tunggu sampai tema benar-benar selesai dimuat dari penyimpanan perangkat
    if (ready && isThemeLoaded && !animate) {
      if (Platform.OS === 'web') {
        // Di Web, reanimated worklet callback pada CSS keyframe sering tidak terpanggil
        // Gunakan timeout transisi standar agar splash overlay menghilang secara mulus
        const fadeTimer = setTimeout(() => setAnimate(true), 0);
        const hideTimer = setTimeout(() => {
          setVisible(false);
        }, DURATION + 100);
        return () => {
          clearTimeout(fadeTimer);
          clearTimeout(hideTimer);
        };
      }

      // Jangan lepas splash native sebelum overlay tema sudah tergambar,
      // kalau tidak pengguna sempat melihat warna tema bawaan.
      if (!overlayLaidOut) return;

      const frame = requestAnimationFrame(() => {
        SplashScreen.hideAsync().finally(() => {
          setAnimate(true);
        });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [ready, isThemeLoaded, animate, overlayLaidOut]);

  if (!visible) return null;

  const splashKeyframe = new Keyframe({
    0: {
      opacity: 1,
      transform: [{ scale: 1 }],
    },
    70: {
      opacity: 0.3,
      transform: [{ scale: 0.98 }],
      easing: Easing.out(Easing.cubic),
    },
    100: {
      opacity: 0,
      transform: [{ scale: 0.96 }],
      easing: Easing.out(Easing.cubic),
    },
  });

  const activeIcon = getPresetIcon(colorPreset);

  const content = (
    <LinearGradient
      colors={colors.headerGradient}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      onLayout={() => setOverlayLaidOut(true)}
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
        <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>Personal Money & Budget</Text>
      </View>
    </LinearGradient>
  );

  return animate ? (
    <Animated.View
      entering={splashKeyframe.duration(DURATION).withCallback((finished) => {
        'worklet';
        if (finished) {
          scheduleOnRN(setVisible, false);
        }
      })}
      style={[styles.splashOverlay, { backgroundColor: colors.heroBg }]}
    >
      {content}
    </Animated.View>
  ) : (
    <View style={[styles.splashOverlay, { backgroundColor: colors.heroBg }]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999999,
  },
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
    elevation: 4,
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