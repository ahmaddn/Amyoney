import * as SplashScreen from 'expo-splash-screen';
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
  const [nativeSplashHidden, setNativeSplashHidden] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      // Fade bawaan splash native iOS agar peralihan ke overlay bertema tidak menghentak
      SplashScreen.setOptions({ fade: true, duration: 200 });
    }
  }, []);

  // Native: lepas splash native segera setelah tema tersimpan dimuat dan overlay
  // bertema selesai tergambar. Jangan menunggu authLoading, karena splash native
  // memakai warna statis dan akan menutupi overlay bertema selama proses login.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!isThemeLoaded || !overlayLaidOut || nativeSplashHidden) return;

    const frame = requestAnimationFrame(() => {
      SplashScreen.hideAsync()
        .catch(() => {})
        .finally(() => setNativeSplashHidden(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [isThemeLoaded, overlayLaidOut, nativeSplashHidden]);

  // Native: setelah splash native hilang, pudarkan overlay bertema begitu app siap.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!ready || !isThemeLoaded || !nativeSplashHidden || animate) return;

    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, [ready, isThemeLoaded, nativeSplashHidden, animate]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Di Web, reanimated worklet callback pada CSS keyframe sering tidak terpanggil
    // Gunakan timeout transisi standar agar splash overlay menghilang secara mulus
    if (ready && isThemeLoaded && !animate) {
      const fadeTimer = setTimeout(() => setAnimate(true), 0);
      const hideTimer = setTimeout(() => {
        setVisible(false);
      }, DURATION + 100);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(hideTimer);
      };
    }
  }, [ready, isThemeLoaded, animate]);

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