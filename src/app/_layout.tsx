import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';

// Menangkap callback redirect autentikasi global di seluruh aplikasi
WebBrowser.maybeCompleteAuthSession();

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { MoneyProvider } from '@/context/money-context';
import { ThemeProvider, useAppTheme } from '@/context/theme-context';
import { UpdateProvider } from '@/context/update-context';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootContent() {
  const { resolvedTheme, isThemeLoaded, colors } = useAppTheme();
  const { loading: authLoading } = useAuth();

  // Samakan warna root window dengan tema aktif di semua fase aplikasi,
  // termasuk setelah splash selesai dan saat tema diganti dari Pengaturan.
  useEffect(() => {
    if (Platform.OS !== 'web') {
      SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
    }
  }, [colors.background]);

  const navigationTheme = useMemo(() => {
    const base = resolvedTheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: resolvedTheme === 'dark',
      colors: {
        ...base.colors,
        primary: colors.brandPrimary,
        background: colors.background,
        card: colors.backgroundElement,
        text: colors.text,
        border: colors.border,
        notification: colors.expense,
      },
    };
  }, [resolvedTheme, colors]);

  return (
    <NavThemeProvider value={navigationTheme}>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" options={{ presentation: 'modal' }} />
        <Stack.Screen name="explore" />
      </Stack>
      <AnimatedSplashOverlay ready={!authLoading && isThemeLoaded} />
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <UpdateProvider>
        <AuthProvider>
          <MoneyProvider>
            <RootContent />
          </MoneyProvider>
        </AuthProvider>
      </UpdateProvider>
    </ThemeProvider>
  );
}
