import { Platform } from 'react-native';
import type { ColorPreset } from '@/constants/theme';

type DynamicIconModule = typeof import('@bsky.app/expo-dynamic-app-icon');

// Preset forest memakai ikon utama (bawaan build). Tiga preset lain
// memakai ikon alternatif yang terdaftar di plugin app.json.
const ALTERNATE_PRESETS = new Set<ColorPreset>(['sapphire', 'obsidian', 'terracotta']);

/**
 * Menyamakan ikon Home Screen dengan preset warna tema aktif.
 * Hanya berjalan di build native Android/iOS; di web dan Expo Go
 * fungsi ini diam tanpa error.
 */
export async function syncAppIconToPreset(preset: ColorPreset): Promise<void> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;

  try {
    // Dimuat saat dipanggil agar build lama (tanpa modul native) tidak crash saat impor.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const dynamicIcon = require('@bsky.app/expo-dynamic-app-icon') as DynamicIconModule;
    const current = dynamicIcon.getAppIcon();

    if (!ALTERNATE_PRESETS.has(preset)) {
      if (current !== null) {
        await dynamicIcon.resetAppIconAsync();
      }
      return;
    }

    if (current !== preset) {
      await dynamicIcon.setAppIconAsync(preset);
    }
  } catch {
    // Build lama atau Expo Go belum memuat modul ikon dinamis.
  }
}
