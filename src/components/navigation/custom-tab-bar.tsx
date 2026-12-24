import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/theme-context';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type TabKey = 'index' | 'transactions' | 'savings' | 'stats' | 'budget' | 'settings';

interface CustomTabBarProps {
  currentTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onPressAdd: () => void;
}

export function CustomTabBar({ currentTab, onSelectTab, onPressAdd }: CustomTabBarProps) {
  const { colors, resolvedTheme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 12);
  const addScale = useSharedValue(1);
  const addButtonStyle = useAnimatedStyle(() => ({ transform: [{ scale: addScale.value }] }));

  return (
    <View
      style={[
        styles.barContainer,
        {
          backgroundColor: resolvedTheme === 'dark' ? colors.backgroundElement : '#FFFFFF',
          borderTopColor: resolvedTheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      <View style={styles.barInner}>
        {/* 1. Tab Beranda (Home modern ala Kippo) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tab Beranda"
          style={styles.tabItem}
          onPress={() => onSelectTab('index')}
          hitSlop={8}
        >
          <Ionicons
            name={currentTab === 'index' ? 'home' : 'home-outline'}
            size={23}
            color={currentTab === 'index' ? colors.text : colors.textSecondary}
          />
        </Pressable>

        {/* 2. Tab Kategori / Pagu Anggaran (Layer stack icon ala Kippo) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tab Pagu Anggaran"
          style={styles.tabItem}
          onPress={() => onSelectTab('budget')}
          hitSlop={8}
        >
          <Ionicons
            name={currentTab === 'budget' ? 'layers' : 'layers-outline'}
            size={23}
            color={currentTab === 'budget' ? colors.text : colors.textSecondary}
          />
        </Pressable>

        {/* 3. CENTER SKY-BLUE GRADIENT SQUIRCLE (+) BUTTON PERSIS KIPPO */}
        <View style={styles.centerActionWrapper}>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Catat Transaksi Baru"
            style={[styles.centerAddPressable, addButtonStyle]}
            onPressIn={() => {
              addScale.value = withTiming(0.94, { duration: 120 });
            }}
            onPressOut={() => {
              addScale.value = withTiming(1, { duration: 120 });
            }}
            onPress={onPressAdd}
          >
            <LinearGradient
              colors={[colors.brandAccent, colors.brandPrimary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={styles.centerAddGradient}
            >
              <Ionicons name="add" size={26} color="#FFFFFF" />
            </LinearGradient>
          </AnimatedPressable>
        </View>

        {/* 4. Tab Riwayat Mutasi (Clock circular arrow ala Kippo) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tab Transaksi"
          style={styles.tabItem}
          onPress={() => onSelectTab('transactions')}
          hitSlop={8}
        >
          <Ionicons
            name={currentTab === 'transactions' ? 'time' : 'time-outline'}
            size={23}
            color={currentTab === 'transactions' ? colors.text : colors.textSecondary}
          />
        </Pressable>

        {/* 5. Tab Pengaturan (Hexagonal nut / settings icon ala Kippo) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tab Pengaturan"
          style={styles.tabItem}
          onPress={() => onSelectTab('settings')}
          hitSlop={8}
        >
          <Ionicons
            name={currentTab === 'settings' ? 'settings' : 'settings-outline'}
            size={22}
            color={currentTab === 'settings' ? colors.text : colors.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    width: '100%',
  },
  barInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 540,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
  },
  centerActionWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  centerAddPressable: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'transparent',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  centerAddGradient: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
