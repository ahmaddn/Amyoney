/**
 * Color Themes and Currency Palette Definitions for Amyoney
 */
import { Platform } from 'react-native';

export type ColorPreset = 'forest' | 'sapphire' | 'obsidian' | 'terracotta';

export const PalettePresets: Record<
  ColorPreset,
  {
    name: string;
    lightPrimary: string;
    lightAccent: string;
    lightHeroBg: string;
    lightHeroText: string;
    lightHeroAccent: string;
    lightBg: string;
    lightBgElement: string;
    lightBgSelected: string;
    lightBorder: string;
    lightIncome: string;
    lightIncomeBg: string;
    lightExpense: string;
    lightExpenseBg: string;
    lightText: string;
    lightTextSecondary: string;
    lightHeaderGradient: [string, string, ...string[]];
    darkPrimary: string;
    darkAccent: string;
    darkHeroBg: string;
    darkHeroText: string;
    darkHeroAccent: string;
    darkBg: string;
    darkBgElement: string;
    darkBgSelected: string;
    darkBorder: string;
    darkIncome: string;
    darkIncomeBg: string;
    darkExpense: string;
    darkExpenseBg: string;
    darkText: string;
    darkTextSecondary: string;
    darkHeaderGradient: [string, string, ...string[]];
  }
> = {
  // Emerald Forest: Nuansa hijau mint pastel Kippo (Clean Sage, Airy Mint & Soft Cream)
  forest: {
    name: 'Emerald Forest',
    lightPrimary: '#1E4738',
    lightAccent: '#38A169',
    lightHeroBg: '#D8F3E5',
    lightHeroText: '#102A20',
    lightHeroAccent: '#2F855A',
    lightBg: '#F8FAF9',
    lightBgElement: '#FFFFFF',
    lightBgSelected: '#EBF4F0',
    lightBorder: 'rgba(0, 0, 0, 0.06)',
    lightIncome: '#276749',
    lightIncomeBg: '#E6FFFA',
    lightExpense: '#E53E3E',
    lightExpenseBg: '#FFF5F5',
    lightText: '#14231C',
    lightTextSecondary: '#718096',
    lightHeaderGradient: ['#D1FAE5', '#E6FFFA', '#F0FDF4', '#F8FAF9'],
    darkPrimary: '#34D399',
    darkAccent: '#10B981',
    darkHeroBg: '#09231B',
    darkHeroText: '#F0FDF4',
    darkHeroAccent: '#34D399',
    darkBg: '#070D0A',
    darkBgElement: '#0F1A14',
    darkBgSelected: '#16281F',
    darkBorder: 'rgba(255, 255, 255, 0.08)',
    darkIncome: '#34D399',
    darkIncomeBg: 'rgba(52, 211, 153, 0.12)',
    darkExpense: '#F87171',
    darkExpenseBg: 'rgba(248, 113, 113, 0.12)',
    darkText: '#F0FDF4',
    darkTextSecondary: '#94A3B8',
    darkHeaderGradient: ['#065F46', '#064E3B', '#09231B', '#070D0A'],
  },
  // Royal Sapphire: Biru langit pastel persis warna foto Kippo (Sky Blue & Cloud White)
  sapphire: {
    name: 'Royal Sapphire',
    lightPrimary: '#0284C7',
    lightAccent: '#0EA5E9',
    lightHeroBg: '#E0F2FE',
    lightHeroText: '#0C4A6E',
    lightHeroAccent: '#0284C7',
    lightBg: '#F8FAFC',
    lightBgElement: '#FFFFFF',
    lightBgSelected: '#F0F9FF',
    lightBorder: 'rgba(0, 0, 0, 0.06)',
    lightIncome: '#0284C7',
    lightIncomeBg: '#E0F2FE',
    lightExpense: '#EF4444',
    lightExpenseBg: '#FEF2F2',
    lightText: '#0F172A',
    lightTextSecondary: '#475569',
    lightHeaderGradient: ['#E0F2FE', '#BAE6FD', '#F0F9FF', '#F8FAFC'],
    darkPrimary: '#38BDF8',
    darkAccent: '#60A5FA',
    darkHeroBg: '#0F1E36',
    darkHeroText: '#F8FAFC',
    darkHeroAccent: '#38BDF8',
    darkBg: '#070A0F',
    darkBgElement: '#101724',
    darkBgSelected: '#192436',
    darkBorder: 'rgba(255, 255, 255, 0.08)',
    darkIncome: '#38BDF8',
    darkIncomeBg: 'rgba(56, 189, 248, 0.12)',
    darkExpense: '#F87171',
    darkExpenseBg: 'rgba(248, 113, 113, 0.12)',
    darkText: '#FFFFFF',
    darkTextSecondary: '#94A3B8',
    darkHeaderGradient: ['#1D4ED8', '#1E3A8A', '#0F172A', '#070A0F'],
  },
  // Midnight Obsidian: Abu-abu platinum minimalis monokrom modern (Airy Silver & Charcoal)
  obsidian: {
    name: 'Midnight Obsidian',
    lightPrimary: '#1E293B',
    lightAccent: '#475569',
    lightHeroBg: '#E2E8F0',
    lightHeroText: '#0F172A',
    lightHeroAccent: '#334155',
    lightBg: '#F8FAFC',
    lightBgElement: '#FFFFFF',
    lightBgSelected: '#F1F5F9',
    lightBorder: 'rgba(0, 0, 0, 0.06)',
    lightIncome: '#334155',
    lightIncomeBg: '#F1F5F9',
    lightExpense: '#DC2626',
    lightExpenseBg: '#FEF2F2',
    lightText: '#0F172A',
    lightTextSecondary: '#64748B',
    lightHeaderGradient: ['#E2E8F0', '#F1F5F9', '#F8FAFC', '#F8FAFC'],
    darkPrimary: '#CBD5E1',
    darkAccent: '#94A3B8',
    darkHeroBg: '#171D25',
    darkHeroText: '#F8FAFC',
    darkHeroAccent: '#CBD5E1',
    darkBg: '#090C10',
    darkBgElement: '#131920',
    darkBgSelected: '#1D2530',
    darkBorder: 'rgba(255, 255, 255, 0.08)',
    darkIncome: '#34D399',
    darkIncomeBg: 'rgba(52, 211, 153, 0.12)',
    darkExpense: '#F87171',
    darkExpenseBg: 'rgba(248, 113, 113, 0.12)',
    darkText: '#FFFFFF',
    darkTextSecondary: '#94A3B8',
    darkHeaderGradient: ['#475569', '#334155', '#1E293B', '#090C10'],
  },
  // Nordic Terracotta: Oranye peach hangat lembut ala Kippo
  terracotta: {
    name: 'Nordic Terracotta',
    lightPrimary: '#9A3412',
    lightAccent: '#EA580C',
    lightHeroBg: '#FFEDD5',
    lightHeroText: '#431407',
    lightHeroAccent: '#C2410C',
    lightBg: '#FFFDFB',
    lightBgElement: '#FFFFFF',
    lightBgSelected: '#FFF7ED',
    lightBorder: 'rgba(0, 0, 0, 0.06)',
    lightIncome: '#C2410C',
    lightIncomeBg: '#FFEDD5',
    lightExpense: '#E11D48',
    lightExpenseBg: '#FFE4E6',
    lightText: '#271712',
    lightTextSecondary: '#7C675F',
    lightHeaderGradient: ['#FFEDD5', '#FFF7ED', '#FFFDFB', '#FFFDFB'],
    darkPrimary: '#FB923C',
    darkAccent: '#F97316',
    darkHeroBg: '#2D140C',
    darkHeroText: '#FFF7ED',
    darkHeroAccent: '#FB923C',
    darkBg: '#0C0806',
    darkBgElement: '#18110D',
    darkBgSelected: '#291C16',
    darkBorder: 'rgba(255, 255, 255, 0.08)',
    darkIncome: '#FB923C',
    darkIncomeBg: 'rgba(251, 146, 60, 0.12)',
    darkExpense: '#FB7185',
    darkExpenseBg: 'rgba(251, 113, 133, 0.12)',
    darkText: '#FFF7ED',
    darkTextSecondary: '#A8A29E',
    darkHeaderGradient: ['#C2410C', '#7C2D12', '#33120A', '#0C0806'],
  },
};

export const Colors = {
  light: {
    brandPrimary: '#1E40AF',
    brandAccent: '#3B82F6',
    heroBg: '#D6EAF8',
    heroText: '#0F172A',
    heroAccent: '#2563EB',
    text: '#0F172A',
    textSecondary: '#64748B',
    background: '#F8FAFC',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#EFF6FF',
    border: '#E2E8F0',
    card: '#FFFFFF',
    income: '#0284C7',
    incomeBg: '#E0F2FE',
    expense: '#EF4444',
    expenseBg: '#FEF2F2',
    primary: '#1E40AF',
    primaryText: '#FFFFFF',
    accentText: '#1E40AF',
    headerGradientStart: '#BAE6FD',
    headerGradientEnd: '#F8FAFC',
    headerGradient: ['#E0F2FE', '#BAE6FD', '#F0F9FF', '#F8FAFC'] as [string, string, ...string[]],
  },
  dark: {
    brandPrimary: '#38BDF8',
    brandAccent: '#60A5FA',
    heroBg: '#0F1E36',
    heroText: '#F8FAFC',
    heroAccent: '#38BDF8',
    text: '#FFFFFF',
    textSecondary: '#94A3B8',
    background: '#070A0F',
    backgroundElement: '#101724',
    backgroundSelected: '#192436',
    border: 'rgba(255, 255, 255, 0.08)',
    card: '#101724',
    income: '#38BDF8',
    incomeBg: 'rgba(56, 189, 248, 0.12)',
    expense: '#F87171',
    expenseBg: 'rgba(248, 113, 113, 0.12)',
    primary: '#38BDF8',
    primaryText: '#070A0F',
    accentText: '#38BDF8',
    headerGradientStart: '#1E3A8A',
    headerGradientEnd: '#070A0F',
    headerGradient: ['#1D4ED8', '#1E3A8A', '#0F172A', '#070A0F'] as [string, string, ...string[]],
  },
};

export type AppThemeColors = {
  [K in keyof typeof Colors.light]: (typeof Colors.light)[K];
};

export type ThemeColor = Exclude<keyof typeof Colors.light, 'headerGradient'>;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
