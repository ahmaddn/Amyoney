import { ScrollView, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { AppThemeColors } from '@/constants/theme';
import { CurrencyCode, formatCompactRupiah } from '@/utils/format';

export interface BudgetComparisonItem {
  key: string;
  label: string;
  sublabel?: string;
  budget: number;
  actual: number;
  actualColor: string;
  caption?: string;
  captionColor?: string;
}

interface BudgetComparisonChartProps {
  items: BudgetComparisonItem[];
  colors: AppThemeColors;
  currency: CurrencyCode;
  isDark: boolean;
  budgetLabel?: string;
  actualLabel?: string;
}

const CHART_HEIGHT = 132;

export function BudgetComparisonChart({
  items,
  colors,
  currency,
  isDark,
  budgetLabel = 'Anggaran',
  actualLabel = 'Aktual',
}: BudgetComparisonChartProps) {
  if (items.length === 0) return null;

  const maxValue = Math.max(
    1,
    ...items.map((item) => Math.max(item.budget, item.actual))
  );
  const budgetBarColor = isDark ? '#475569' : '#CBD5E1';

  return (
    <View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: budgetBarColor }]} />
          <ThemedText style={[styles.legendText, { color: colors.textSecondary }]}>
            {budgetLabel}
          </ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendSwatch,
              { backgroundColor: items[0]?.actualColor || colors.brandPrimary },
            ]}
          />
          <ThemedText style={[styles.legendText, { color: colors.textSecondary }]}>
            {actualLabel}
          </ThemedText>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chartContent}
      >
        {items.map((item) => {
          const budgetHeight = Math.max(0, Math.round((item.budget / maxValue) * CHART_HEIGHT));
          const actualHeight = Math.max(0, Math.round((item.actual / maxValue) * CHART_HEIGHT));
          return (
            <View key={item.key} style={styles.column}>
              <View style={[styles.barArea, { height: CHART_HEIGHT }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: budgetHeight > 0 ? Math.max(3, budgetHeight) : 0,
                      backgroundColor: budgetBarColor,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: actualHeight > 0 ? Math.max(3, actualHeight) : 0,
                      backgroundColor: item.actualColor,
                    },
                  ]}
                />
              </View>

              <ThemedText
                style={[styles.valueText, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatCompactRupiah(item.actual, currency)}
              </ThemedText>

              {item.caption ? (
                <ThemedText
                  style={[
                    styles.captionText,
                    { color: item.captionColor || colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {item.caption}
                </ThemedText>
              ) : null}

              <ThemedText
                style={[styles.labelText, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
                {item.label}
              </ThemedText>
              {item.sublabel ? (
                <ThemedText
                  style={[styles.subLabelText, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {item.sublabel}
                </ThemedText>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chartContent: {
    paddingVertical: 4,
    paddingRight: 8,
    gap: 4,
  },
  column: {
    width: 72,
    alignItems: 'center',
  },
  barArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    width: '100%',
  },
  bar: {
    width: 16,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  valueText: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  captionText: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  labelText: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 13,
  },
  subLabelText: {
    fontSize: 9,
    textAlign: 'center',
    marginTop: 1,
  },
});
