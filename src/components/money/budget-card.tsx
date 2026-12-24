import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/theme-context';
import { BudgetProgress } from '@/types/money';
import { formatRupiah } from '@/utils/format';
import { ThemedText } from '../themed-text';

interface BudgetCardProps {
  progress: BudgetProgress;
  onEditBudget?: (category: BudgetProgress['category']) => void;
  onEditCategory?: (category: BudgetProgress['category']) => void;
}

export function BudgetCard({ progress, onEditBudget, onEditCategory }: BudgetCardProps) {
  const { colors, currency } = useAppTheme();
  const { category, allocated, spent, remaining, percentUsed, isOverBudget } = progress;

  // Bar progress: Fresh Lime untuk kondisi aman, Terracotta bila overbudget
  const barColor = isOverBudget ? colors.expense : colors.brandAccent;
  const iconName = category.icon || 'cart-outline';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.backgroundElement,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.leftInfoRow}>
          <View style={[styles.iconCircle, { backgroundColor: category.color ? `${category.color}22` : colors.backgroundSelected }]}>
            <Ionicons name={iconName as any} size={18} color={category.color || colors.brandPrimary} />
          </View>
          <View style={styles.titleArea}>
            <ThemedText style={[styles.categoryName, { color: colors.text }]}>
              {category.name}
            </ThemedText>
            <ThemedText style={[styles.ratioText, { color: colors.textSecondary }]}>
              {formatRupiah(spent, currency)} <ThemedText style={{ color: colors.textSecondary, opacity: 0.7 }}>/ {formatRupiah(allocated, currency)}</ThemedText>
            </ThemedText>
          </View>
        </View>

        <View style={styles.actionButtonGroup}>
          {onEditBudget && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ubah pagu anggaran kategori ${category.name}`}
              onPress={() => onEditBudget(category)}
              hitSlop={8}
              style={[
                styles.editBtn,
                {
                  backgroundColor: colors.backgroundSelected,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="pencil-outline" size={12} color={colors.text} style={{ marginRight: 3 }} />
              <ThemedText style={[styles.editText, { color: colors.text }]}>
                Atur
              </ThemedText>
            </Pressable>
          )}

          {onEditCategory && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ubah detail kategori ${category.name}`}
              onPress={() => onEditCategory(category)}
              hitSlop={8}
              style={[
                styles.iconOnlyBtn,
                {
                  backgroundColor: colors.backgroundSelected,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="ellipsis-horizontal" size={14} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Progress track presisi 4px ala Kippo */}
      <View style={[styles.track, { backgroundColor: colors.backgroundSelected }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.min(percentUsed, 100)}%`,
              backgroundColor: barColor,
            },
          ]}
        />
      </View>

      <View style={styles.footerRow}>
        <ThemedText
          style={[
            styles.statusText,
            { color: isOverBudget ? colors.expense : colors.textSecondary },
          ]}
        >
          {isOverBudget
            ? `Melebihi ${formatRupiah(Math.abs(remaining), currency)}`
            : `Tersisa ${formatRupiah(remaining, currency)}`}
        </ThemedText>
        <ThemedText
          style={[
            styles.percentText,
            { color: isOverBudget ? colors.expense : colors.text },
          ]}
        >
          {percentUsed}%
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 10,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  leftInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleArea: {
    flex: 1,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  ratioText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  actionButtonGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  iconOnlyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    fontSize: 12,
    fontWeight: '700',
  },
  track: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 6,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
