import { ColorPreset } from '@/constants/theme';

/**
 * Peta lambang aplikasi resmi untuk setiap preset warna tema.
 * Menggunakan aset PNG masing-masing preset di `assets/images/` agar
 * dapat dirender langsung di Android, iOS, dan Web tanpa transformer SVG.
 */
export const PRESET_ICONS: Record<ColorPreset, number> = {
  forest: require('@/assets/images/icon-forest.png'),
  sapphire: require('@/assets/images/icon-sapphire.png'),
  obsidian: require('@/assets/images/icon-obsidian.png'),
  terracotta: require('@/assets/images/icon-terracotta.png'),
};

/**
 * Mendapatkan lambang aplikasi sesuai preset tema aktif.
 */
export function getPresetIcon(preset: ColorPreset | undefined): number {
  if (preset && preset in PRESET_ICONS) {
    return PRESET_ICONS[preset];
  }
  return PRESET_ICONS.forest;
}