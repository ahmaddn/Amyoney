import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/context/theme-context';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

// Minggu dimulai Senin agar sesuai kebiasaan kalender Indonesia.
const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function parseDateValue(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function toDateValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Tampilan tanggal untuk pengguna, format dd/mm/yyyy. */
export function formatDateValue(value: string): string {
  const date = parseDateValue(value);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
}

interface DatePickerModalProps {
  visible: boolean;
  value: string;
  title?: string;
  onSelect: (dateValue: string) => void;
  onClose: () => void;
}

export function DatePickerModal({ visible, value, title = 'Pilih Tanggal', onSelect, onClose }: DatePickerModalProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  // Komponen dipasang ulang setiap kali dibuka, jadi bulan awal cukup diambil dari tanggal terpilih.
  const [viewYear, setViewYear] = useState(() => parseDateValue(value).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => parseDateValue(value).getMonth());

  const selectedValue = useMemo(() => {
    const date = parseDateValue(value);
    return toDateValue(date);
  }, [value]);

  const todayValue = toDateValue(new Date());

  const weeks = useMemo(() => {
    const firstDayOffset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstDayOffset; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) cells.push(new Date(viewYear, viewMonth, day));
    while (cells.length % 7 !== 0) cells.push(null);

    const rows: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [viewYear, viewMonth]);

  const shiftMonth = (step: number) => {
    const next = new Date(viewYear, viewMonth + step, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tutup pemilih tanggal" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.backgroundElement,
              paddingBottom: Math.max(16, insets.bottom + 12),
            },
          ]}
        >
          <View style={styles.headerRow}>
            <ThemedText style={[styles.title, { color: colors.text }]}>{title}</ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup pemilih tanggal"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.monthRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bulan sebelumnya"
              onPress={() => shiftMonth(-1)}
              style={styles.monthNavBtn}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
            <ThemedText style={[styles.monthLabel, { color: colors.text }]}>
              {MONTH_NAMES[viewMonth]} {viewYear}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bulan berikutnya"
              onPress={() => shiftMonth(1)}
              style={styles.monthNavBtn}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAY_LABELS.map((label) => (
              <View key={label} style={styles.cell}>
                <ThemedText style={[styles.weekdayLabel, { color: colors.textSecondary }]}>{label}</ThemedText>
              </View>
            ))}
          </View>

          {weeks.map((week, weekIndex) => (
            <View key={`week-${weekIndex}`} style={styles.weekRow}>
              {week.map((date, dayIndex) => {
                if (!date) return <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.cell} />;

                const dateValue = toDateValue(date);
                const isSelected = dateValue === selectedValue;
                const isToday = dateValue === todayValue;

                return (
                  <Pressable
                    key={dateValue}
                    accessibilityRole="button"
                    accessibilityLabel={formatDateValue(dateValue)}
                    accessibilityState={{ selected: isSelected }}
                    style={styles.cell}
                    onPress={() => onSelect(dateValue)}
                  >
                    <View
                      style={[
                        styles.dayBubble,
                        isSelected && { backgroundColor: colors.brandPrimary },
                        !isSelected && isToday && { borderWidth: 1, borderColor: colors.brandPrimary },
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.dayText,
                          { color: isSelected ? '#FFFFFF' : colors.text, fontWeight: isSelected ? '700' : '500' },
                        ]}
                      >
                        {date.getDate()}
                      </ThemedText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <View style={styles.footerRow}>
            <Pressable
              accessibilityRole="button"
              style={[styles.footerBtn, { borderColor: colors.border }]}
              onPress={() => onSelect(todayValue)}
            >
              <ThemedText style={[styles.footerText, { color: colors.text }]}>Hari Ini</ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[styles.footerBtn, { borderColor: colors.border }]}
              onPress={onClose}
            >
              <ThemedText style={[styles.footerText, { color: colors.text }]}>Batal</ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthNavBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekRow: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayBubble: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 14,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
