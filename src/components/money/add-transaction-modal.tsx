import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { audioService } from '@/services/audio-service';
import { hapticService } from '@/services/haptic-service';
import { receiptScannerService } from '@/services/receipt-scanner-service';
import { Category, TransactionType, Wallet } from '@/types/money';
import { formatRupiah } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from '../themed-text';
import { CategoryPickerModal } from './category-picker-modal';

interface AddTransactionModalProps {
  visible: boolean;
  initialType?: TransactionType;
  autoScan?: boolean;
  wallets: Wallet[];
  categories: Category[];
  onClose: () => void;
  onRequireAuth?: (featureName: string) => void;
  onAddCategory?: (newCategory: { name: string; type: 'expense' | 'income'; icon: string; color: string }) => Promise<void>;
  onSubmit: (data: {
    amount: number;
    type: TransactionType;
    date: string;
    categoryId?: string;
    walletId: string;
    toWalletId?: string;
    note?: string;
  }) => void;
}

export function AddTransactionModal({
  visible,
  initialType = 'expense',
  autoScan = false,
  wallets,
  categories,
  onClose,
  onRequireAuth,
  onAddCategory,
  onSubmit,
}: AddTransactionModalProps) {
  const { colors, currency } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { user, isGuest } = useAuth();

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [walletId, setWalletId] = useState<string>('');
  const [toWalletId, setToWalletId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const [isWalletPickerOpen, setIsWalletPickerOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Auto scan jika dipicu dari aksi pindai struk
  useEffect(() => {
    if (visible && autoScan) {
      const timer = setTimeout(() => {
        handleScanReceipt(true);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [visible, autoScan]);

  // Inisialisasi walletId & categoryId secara dinamis
  useEffect(() => {
    if (visible) {
      if (wallets.length > 0 && !walletId) {
        const defaultW = wallets.find((w) => w.isDefault && w.isActive !== false) || wallets.find((w) => w.isActive !== false) || wallets[0];
        setWalletId(defaultW?.id || '');
      }
      if (wallets.length > 1 && !toWalletId) {
        const secondW = wallets.find((w) => w.id !== walletId && w.isActive !== false) || wallets[1];
        setToWalletId(secondW?.id || '');
      }
      const validCategories = categories.filter((c) => c.type === type);
      if (validCategories.length > 0 && !categoryId) {
        setCategoryId(validCategories[0].id);
      }
    }
  }, [visible, wallets, categories, type, walletId, toWalletId, categoryId]);

  // Sesuaikan categoryId saat tipe berubah
  useEffect(() => {
    const validCats = categories.filter((c) => c.type === type);
    if (validCats.length > 0) {
      if (!categoryId || !validCats.some((c) => c.id === categoryId)) {
        setCategoryId(validCats[0].id);
      }
    }
  }, [type, categories]);

  const filteredCategories = categories.filter((c) => c.type === type);
  const activeWallet = wallets.find((w) => w.id === walletId) || wallets[0];
  const activeToWallet = wallets.find((w) => w.id === toWalletId) || wallets[1];

  const handleScanReceipt = async (useCamera: boolean = false) => {
    if (!user || isGuest) {
      if (onRequireAuth) {
        onClose();
        onRequireAuth('Pindai Struk Foto (Kamera & Galeri)');
        return;
      }
    }

    try {
      setIsScanning(true);
      setErrorMessage('');
      const imageUri = await receiptScannerService.pickReceiptImage(useCamera);
      if (imageUri) {
        const result = await receiptScannerService.scanReceiptImage(imageUri);
        if (result.amount) {
          setAmountStr(String(result.amount));
        }
        if (result.note) {
          setNote(result.note);
        }
        setType('expense');
        audioService.playSuccessSound();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengakses kamera/galeri';
      setErrorMessage(msg);
    } finally {
      setIsScanning(false);
    }
  };

  // Handler Keypad Angka Bawaan
  const handleKeypadPress = (val: string) => {
    hapticService.light();
    setErrorMessage('');
    if (val === 'DEL') {
      setAmountStr((prev) => prev.slice(0, -1));
    } else if (val === '000') {
      if (!amountStr || amountStr === '0') return;
      if (amountStr.length + 3 > 12) return;
      setAmountStr((prev) => prev + '000');
    } else {
      if (amountStr === '0') {
        setAmountStr(val);
      } else {
        if (amountStr.length >= 12) return;
        setAmountStr((prev) => prev + val);
      }
    }
  };

  const handleSave = () => {
    const cleanAmount = parseInt(amountStr.replace(/[^0-9]/g, ''), 10);
    if (!cleanAmount || cleanAmount <= 0) {
      hapticService.warning();
      setErrorMessage('Masukkan nominal angka');
      return;
    }
    const activeWalletId = walletId || wallets[0]?.id;
    if (!activeWalletId) {
      hapticService.warning();
      setErrorMessage('Pilih dompet');
      return;
    }
    if (type === 'transfer' && activeWalletId === toWalletId) {
      hapticService.warning();
      setErrorMessage('Dompet tujuan harus berbeda');
      return;
    }

    const activeCategoryId = type !== 'transfer' ? (categoryId || filteredCategories[0]?.id) : undefined;

    setErrorMessage('');

    // Mainkan efek audio sukses & getaran native sukses
    audioService.playSuccessSound();
    hapticService.success();

    onSubmit({
      amount: cleanAmount,
      type,
      date: selectedDate,
      walletId: activeWalletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      categoryId: activeCategoryId,
      note: note.trim() || undefined,
    });

    setAmountStr('');
    setNote('');
    onClose();
  };

  const isToday = selectedDate === new Date().toISOString().slice(0, 10);
  const formattedDisplayAmount = amountStr ? formatRupiah(parseInt(amountStr, 10) || 0, currency) : '0';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <Pressable style={styles.backdropPressable} onPress={onClose} />
        <View
          style={[
            styles.containerSheet,
            {
              backgroundColor: colors.backgroundElement,
              paddingBottom: Math.max(16, insets.bottom),
            },
          ]}
        >
          {/* 1. HEADER ATAS ALA KIPPO (Back / Close | Add Activity) */}
          <View style={styles.topHeaderBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              onPress={onClose}
              style={[styles.closeCircleBtn, { backgroundColor: colors.backgroundSelected }]}
              hitSlop={12}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>

            <ThemedText style={[styles.headerTitleText, { color: colors.text }]}>
              {type === 'expense' ? 'Catat Pengeluaran' : type === 'income' ? 'Catat Pemasukan' : 'Transfer Dompet'}
            </ThemedText>

            <View style={[styles.currencyPill, { backgroundColor: colors.backgroundSelected }]}>
              <ThemedText style={[styles.currencyPillText, { color: colors.text }]}>
                {currency}
              </ThemedText>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollableFormContent}>
            {/* 2. CARD SUMBER DARI DOMPET PERSIS FOTO KIPPO */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ganti Dompet Sumber"
              style={[
                styles.sourceWalletCard,
                {
                  backgroundColor: colors.backgroundSelected,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setIsWalletPickerOpen(true)}
            >
              <View style={styles.sourceWalletLeft}>
                <ThemedText style={[styles.fromLabel, { color: colors.textSecondary }]}>
                  {type === 'income' ? 'masuk ke ' : 'dari '}<ThemedText style={{ color: colors.text, fontWeight: '700' }}>{activeWallet?.name || 'Dompet'}</ThemedText>
                </ThemedText>
                <ThemedText style={[styles.sourceWalletBalance, { color: colors.text }]}>
                  {formatRupiah(activeWallet?.balance || 0, currency)}
                </ThemedText>
              </View>

              <View style={styles.sourceWalletRight}>
                {/* Aksen Kartu Mini & Dropdown Chevron */}
                <View style={[styles.miniCardShape, { backgroundColor: activeWallet?.color || colors.brandPrimary }]}>
                  <Ionicons name="card-outline" size={16} color="#FFFFFF" />
                </View>
                <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
              </View>
            </Pressable>

            {/* 3. TYPE SWITCHER SEGMENTED PILLS PERSIS KIPPO */}
            <View style={styles.typeSwitcherRow}>
              <ThemedText style={[styles.typeLabel, { color: colors.textSecondary }]}>Jenis</ThemedText>
              <View style={[styles.typeSegmentedContainer, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
                {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
                  const isSelected = type === t;
                  const label = t === 'expense' ? 'Pengeluaran' : t === 'income' ? 'Pemasukan' : 'Transfer';
                  const activeBg = t === 'expense' ? colors.expense : t === 'income' ? colors.income : colors.brandAccent;
                  return (
                    <Pressable
                      key={t}
                      accessibilityRole="button"
                      accessibilityLabel={`Pilih Jenis ${label}`}
                      style={[
                        styles.typeSegmentedBtn,
                        isSelected && { backgroundColor: activeBg },
                      ]}
                      onPress={() => setType(t)}
                    >
                      <ThemedText
                        style={[
                          styles.typeSegmentedText,
                          { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                          isSelected && { fontWeight: '700' },
                        ]}
                      >
                        {label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4. AREA NOMINAL TERPUSAT & RAPI */}
            <View style={styles.heroAmountArea}>
              <ThemedText style={[styles.amountLabelText, { color: colors.textSecondary }]}>
                Nominal
              </ThemedText>
              <ThemedText
                style={[
                  styles.heroAmountValue,
                  { color: amountStr ? (type === 'expense' ? colors.expense : colors.income) : colors.text },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.65}
              >
                {formattedDisplayAmount}
              </ThemedText>
              <ThemedText style={[styles.currentBalanceSub, { color: colors.textSecondary }]}>
                Saldo {activeWallet?.name || 'Dompet'}: {formatRupiah(activeWallet?.balance || 0, currency)}
              </ThemedText>
            </View>

            {/* 5. PILIHAN KATEGORI HORIZONTAL (Expense & Income) */}
            {type !== 'transfer' ? (
              <View style={styles.categoryHorizontalSection}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryHorizontalScroll}>
                  {filteredCategories.map((c) => {
                    const isSelected = (categoryId || filteredCategories[0]?.id) === c.id;
                    const iconName = c.icon || (type === 'expense' ? 'cart-outline' : 'cash-outline');
                    return (
                      <Pressable
                        key={c.id}
                        style={[
                          styles.catPillChip,
                          {
                            backgroundColor: isSelected ? (c.color || colors.brandPrimary) : colors.backgroundSelected,
                            borderColor: isSelected ? (c.color || colors.brandPrimary) : colors.border,
                          },
                        ]}
                        onPress={() => setCategoryId(c.id)}
                      >
                        <Ionicons
                          name={iconName as any}
                          size={14}
                          color={isSelected ? '#FFFFFF' : (c.color || colors.text)}
                        />
                        <ThemedText
                          style={[
                            styles.catPillText,
                            { color: isSelected ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {c.name}
                        </ThemedText>
                      </Pressable>
                    );
                  })}

                  <Pressable
                    style={[styles.catPillChip, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}
                    onPress={() => setIsCategoryPickerOpen(true)}
                  >
                    <Ionicons name="add" size={15} color={colors.textSecondary} />
                    <ThemedText style={[styles.catPillText, { color: colors.textSecondary }]}>
                      Tambah +
                    </ThemedText>
                  </Pressable>
                </ScrollView>
              </View>
            ) : (
              /* Mode Transfer: Pemilih Dompet Asal & Tujuan */
              <View style={styles.transferArea}>
                <View style={[styles.transferCard, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
                  <View style={styles.transferRow}>
                    <ThemedText style={[styles.transferLabel, { color: colors.textSecondary }]}>Dari:</ThemedText>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, marginLeft: 8 }}>
                      {wallets.map((w) => (
                        <Pressable
                          key={w.id}
                          style={[
                            styles.transferWalletChip,
                            {
                              backgroundColor: walletId === w.id ? colors.brandPrimary : colors.backgroundElement,
                              borderColor: walletId === w.id ? colors.brandPrimary : colors.border,
                            },
                          ]}
                          onPress={() => setWalletId(w.id)}
                        >
                          <ThemedText style={[styles.transferWalletText, { color: walletId === w.id ? '#FFFFFF' : colors.text }]}>
                            {w.name}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>

                  <View style={[styles.transferRow, { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }]}>
                    <ThemedText style={[styles.transferLabel, { color: colors.textSecondary }]}>Ke:</ThemedText>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, marginLeft: 8 }}>
                      {wallets.map((w) => (
                        <Pressable
                          key={w.id}
                          style={[
                            styles.transferWalletChip,
                            {
                              backgroundColor: toWalletId === w.id ? colors.brandPrimary : colors.backgroundElement,
                              borderColor: toWalletId === w.id ? colors.brandPrimary : colors.border,
                            },
                          ]}
                          onPress={() => setToWalletId(w.id)}
                        >
                          <ThemedText style={[styles.transferWalletText, { color: toWalletId === w.id ? '#FFFFFF' : colors.text }]}>
                            {w.name}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                </View>
              </View>
            )}

            {/* 6. INPUT CATATAN DILENGKAPI SHORTCUT SCAN STRUK */}
            <View style={[styles.noteInputRow, { backgroundColor: colors.backgroundSelected, borderColor: colors.border }]}>
              <Ionicons name="pencil-outline" size={15} color={colors.textSecondary} style={{ marginRight: 8 }} />
              <TextInput
                style={[styles.noteInputField, { color: colors.text }]}
                placeholder="Catatan transaksi ini..."
                placeholderTextColor={colors.textSecondary}
                value={note}
                onChangeText={setNote}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Pindai Struk Foto"
                onPress={() => handleScanReceipt(true)}
                style={styles.cameraIconBtn}
                hitSlop={8}
              >
                <Ionicons
                  name="camera-outline"
                  size={19}
                  color={isScanning ? colors.brandPrimary : colors.textSecondary}
                />
              </Pressable>
            </View>

            {errorMessage ? (
              <ThemedText style={[styles.errorMsgText, { color: colors.expense }]}>
                {errorMessage}
              </ThemedText>
            ) : null}

            {/* 8. KEYPAD ANGKA INTEGRASI */}
            <View style={styles.keypadGrid}>
              <View style={styles.keypadRow}>
                {['7', '8', '9'].map((k) => (
                  <Pressable
                    key={k}
                    style={[styles.keypadKey, { backgroundColor: colors.backgroundSelected }]}
                    onPress={() => handleKeypadPress(k)}
                  >
                    <ThemedText style={[styles.keyText, { color: colors.text }]}>{k}</ThemedText>
                  </Pressable>
                ))}
                <Pressable
                  style={[styles.keypadKey, styles.keypadDateKey, { backgroundColor: colors.backgroundSelected }]}
                  onPress={() => setIsDatePickerOpen(true)}
                >
                  <Ionicons name="calendar-outline" size={14} color={colors.brandPrimary} style={{ marginRight: 3 }} />
                  <ThemedText style={[styles.keyDateText, { color: colors.brandPrimary }]} numberOfLines={1}>
                    {isToday ? 'Hari ini' : selectedDate.slice(5)}
                  </ThemedText>
                </Pressable>
              </View>

              <View style={styles.keypadRow}>
                {['4', '5', '6'].map((k) => (
                  <Pressable
                    key={k}
                    style={[styles.keypadKey, { backgroundColor: colors.backgroundSelected }]}
                    onPress={() => handleKeypadPress(k)}
                  >
                    <ThemedText style={[styles.keyText, { color: colors.text }]}>{k}</ThemedText>
                  </Pressable>
                ))}
                <Pressable
                  style={[styles.keypadKey, { backgroundColor: colors.backgroundSelected }]}
                  onPress={() => handleKeypadPress('DEL')}
                >
                  <Ionicons name="backspace-outline" size={20} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.keypadRow}>
                {['1', '2', '3'].map((k) => (
                  <Pressable
                    key={k}
                    style={[styles.keypadKey, { backgroundColor: colors.backgroundSelected }]}
                    onPress={() => handleKeypadPress(k)}
                  >
                    <ThemedText style={[styles.keyText, { color: colors.text }]}>{k}</ThemedText>
                  </Pressable>
                ))}
                <Pressable
                  style={[styles.keypadKey, { backgroundColor: colors.backgroundSelected }]}
                  onPress={() => handleKeypadPress('000')}
                >
                  <ThemedText style={[styles.keyText, { color: colors.text, fontSize: 16 }]}>000</ThemedText>
                </Pressable>
              </View>

              <View style={styles.keypadRow}>
                {['0'].map((k) => (
                  <Pressable
                    key={k}
                    style={[styles.keypadKey, { backgroundColor: colors.backgroundSelected, flex: 1 }]}
                    onPress={() => handleKeypadPress(k)}
                  >
                    <ThemedText style={[styles.keyText, { color: colors.text }]}>{k}</ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* 9. TOMBOL UTAMA LEBAR "SIMPAN TRANSAKSI" PERSIS KIPPO */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tambahkan Aktivitas Transaksi"
              style={[
                styles.addSubmitPillBtn,
                {
                  backgroundColor: type === 'expense' ? colors.expense : type === 'income' ? colors.income : colors.brandAccent,
                  shadowColor: type === 'expense' ? colors.expense : type === 'income' ? colors.income : colors.brandAccent,
                },
              ]}
              onPress={handleSave}
            >
              <ThemedText style={styles.addSubmitPillText}>
                {type === 'expense' ? 'Simpan Pengeluaran' : type === 'income' ? 'Simpan Pemasukan' : 'Kirim Transfer'}
              </ThemedText>
            </Pressable>
          </ScrollView>
        </View>
      </View>

      {/* Modal Pemilih Dompet Cepat */}
      <Modal visible={isWalletPickerOpen} transparent={true} animationType="fade">
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.backdropPressable} onPress={() => setIsWalletPickerOpen(false)} />
          <View style={[styles.pickerDialog, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <ThemedText style={[styles.pickerDialogTitle, { color: colors.text }]}>
              Pilih Sumber Dompet
            </ThemedText>
            {wallets.map((w) => {
              const isSelected = walletId === w.id;
              return (
                <Pressable
                  key={w.id}
                  style={[
                    styles.walletOptionRow,
                    isSelected && { backgroundColor: colors.backgroundSelected },
                  ]}
                  onPress={() => {
                    setWalletId(w.id);
                    setIsWalletPickerOpen(false);
                  }}
                >
                  <View style={[styles.walletDot, { backgroundColor: w.color || colors.brandPrimary }]} />
                  <ThemedText style={[styles.walletOptionName, { color: colors.text, fontWeight: isSelected ? '700' : '500' }]}>
                    {w.name}
                  </ThemedText>
                  <ThemedText style={[styles.walletOptionBalance, { color: colors.textSecondary }]}>
                    {formatRupiah(w.balance, currency)}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Modal Pemilih Tanggal Cepat */}
      <Modal visible={isDatePickerOpen} transparent={true} animationType="fade">
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.backdropPressable} onPress={() => setIsDatePickerOpen(false)} />
          <View style={[styles.pickerDialog, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <ThemedText style={[styles.pickerDialogTitle, { color: colors.text }]}>
              Pilih Tanggal Transaksi
            </ThemedText>
            {[
              { label: 'Hari Ini', val: new Date().toISOString().slice(0, 10) },
              {
                label: 'Kemarin',
                val: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
              },
              {
                label: '2 Hari Lalu',
                val: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().slice(0, 10),
              },
            ].map((d) => (
              <Pressable
                key={d.val}
                style={[
                  styles.walletOptionRow,
                  selectedDate === d.val && { backgroundColor: colors.backgroundSelected },
                ]}
                onPress={() => {
                  setSelectedDate(d.val);
                  setIsDatePickerOpen(false);
                }}
              >
                <ThemedText style={[styles.walletOptionName, { color: colors.text, fontWeight: selectedDate === d.val ? '700' : '500' }]}>
                  {d.label} ({d.val})
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>

      {/* Modal Grid Lengkap & Tambah Kategori Kustom */}
      {type !== 'transfer' && (
        <CategoryPickerModal
          visible={isCategoryPickerOpen}
          type={type}
          categories={categories}
          selectedCategoryId={categoryId}
          onSelectCategory={(id) => setCategoryId(id)}
          onAddCategory={async (newCat) => {
            if (onAddCategory) {
              await onAddCategory(newCat);
            }
          }}
          onClose={() => setIsCategoryPickerOpen(false)}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  backdropPressable: {
    ...StyleSheet.absoluteFill,
  },
  containerSheet: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingTop: 16,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  topHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  closeCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleText: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  currencyPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  currencyPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollableFormContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  sourceWalletCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
  },
  sourceWalletLeft: {
    gap: 4,
  },
  fromLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  sourceWalletBalance: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  sourceWalletRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniCardShape: {
    width: 32,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeSwitcherRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  typeLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  typeSegmentedContainer: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  typeSegmentedBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  typeSegmentedText: {
    fontSize: 12,
    fontWeight: '600',
  },
  heroAmountArea: {
    alignItems: 'center',
    marginVertical: 14,
  },
  amountLabelText: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  heroAmountValue: {
    fontSize: 38,
    lineHeight: 48,
    fontWeight: '800',
    letterSpacing: -1,
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  currentBalanceSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  categoryHorizontalSection: {
    marginVertical: 10,
  },
  categoryHorizontalScroll: {
    flexDirection: 'row',
  },
  catPillChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  transferArea: {
    marginVertical: 12,
  },
  transferCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transferLabel: {
    fontSize: 13,
    fontWeight: '600',
    width: 45,
  },
  transferWalletChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    marginRight: 8,
  },
  transferWalletText: {
    fontSize: 12,
    fontWeight: '600',
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 10,
  },
  noteInputField: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  cameraIconBtn: {
    padding: 4,
    marginLeft: 6,
  },
  errorMsgText: {
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 6,
  },
  keypadGrid: {
    gap: 8,
    marginTop: 8,
    marginBottom: 16,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keypadKey: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keypadDateKey: {
    flexDirection: 'row',
  },
  keyText: {
    fontSize: 19,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  keyDateText: {
    fontSize: 11,
    fontWeight: '700',
  },
  addSubmitPillBtn: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  addSubmitPillText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  pickerDialog: {
    width: '85%',
    maxWidth: 340,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    alignSelf: 'center',
    marginVertical: 'auto',
  },
  pickerDialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 14,
  },
  walletOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  walletDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  walletOptionName: {
    flex: 1,
    fontSize: 13,
  },
  walletOptionBalance: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
