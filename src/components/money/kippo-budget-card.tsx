import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/theme-context';
import { BudgetProgress } from '@/types/money';
import { formatRupiah } from '@/utils/format';
import { ThemedText } from '../themed-text';

interface KippoBudgetMiniCardProps {
  progress: BudgetProgress;
  onPress?: () => void;
  style?: any;
}

export function KippoBudgetMiniCard({ progress, onPress, style }: KippoBudgetMiniCardProps) {
  const { colors, currency } = useAppTheme();
  const { category, allocated, spent, percentUsed, isOverBudget } = progress;

  // Persentase clamp 0..100
  const progressPercent = Math.min(100, Math.max(0, percentUsed));
  const barColor = isOverBudget ? colors.expense : colors.brandAccent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Anggaran ${category.name}`}
      style={[
        styles.card,
        {
          backgroundColor: colors.backgroundElement,
          borderColor: colors.border,
          shadowColor: '#000000',
        },
        style,
      ]}
      onPress={onPress}
    >
      {/* Icon Badge Kecil Minimalis */}
      <View
        style={[
          styles.iconBadge,
          {
            backgroundColor: category.color ? `${category.color}15` : colors.backgroundSelected,
          },
        ]}
      >
        <Ionicons
          name={(category.icon as any) || 'receipt-outline'}
          size={16}
          color={category.color || colors.brandPrimary}
        />
      </View>

      <ThemedText style={[styles.categoryName, { color: colors.text }]} numberOfLines={1}>
        {category.name}
      </ThemedText>

      {/* Mini Progress Track */}
      <View style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${progressPercent}%`,
              backgroundColor: barColor,
            },
          ]}
        />
      </View>

      {/* Rasio Terpakai / Total */}
      <View style={styles.amountRow}>
        <ThemedText style={[styles.spentText, { color: colors.text }]}>
          {formatRupiah(spent, currency)}
        </ThemedText>
        <ThemedText style={[styles.slashText, { color: colors.textSecondary }]}>/</ThemedText>
        <ThemedText style={[styles.totalText, { color: colors.textSecondary }]}>
          {formatRupiah(allocated, currency)}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 148,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    marginRight: 12,
    justifyContent: 'space-between',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  categoryName: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 10,
  },
  track: {
    height: 4,
    borderRadius: 2,
    width: '100%',
    overflow: 'hidden',
    marginBottom: 10,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  spentText: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  slashText: {
    fontSize: 11,
    fontWeight: '400',
  },
  totalText: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});

