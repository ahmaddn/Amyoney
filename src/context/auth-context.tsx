import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from 'firebase/auth';
import { authService } from '@/services/auth-service';

interface AuthContextType {
  user: User | null;
  isGuest: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
  exitGuestMode: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isGuest: false,
  loading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  continueAsGuest: () => {},
  exitGuestMode: () => {},
});

const GUEST_STORAGE_KEY = 'amyoney_guest_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};

    // Baca sesi tamu dari AsyncStorage (berlaku di Android, iOS, dan Web) sebelum
    // berlangganan status auth agar sesi tamu tidak hilang saat aplikasi dibuka ulang.
    const init = async () => {
      try {
        const guestSaved = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
        if (!cancelled && guestSaved === 'true') {
          setIsGuest(true);
        }
      } catch {
        // Storage fallback
      }
      if (cancelled) return;

      unsubscribe = authService.subscribeAuth(async (u) => {
        setUser(u);
        if (u) {
          // Login berhasil: akhiri sesi tamu. Data lokal tiap pengguna dipisahkan,
          // jadi data tamu/akun lain tidak lagi disalin otomatis ke akun ini.
          setIsGuest(false);
          AsyncStorage.removeItem(GUEST_STORAGE_KEY).catch(() => {});
        }
        setLoading(false);
      });
    };

    init();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const continueAsGuest = () => {
    setIsGuest(true);
    AsyncStorage.setItem(GUEST_STORAGE_KEY, 'true').catch(() => {});
  };

  const exitGuestMode = () => {
    setIsGuest(false);
    AsyncStorage.removeItem(GUEST_STORAGE_KEY).catch(() => {});
  };

  const signInWithGoogle = async () => {
    await authService.signInWithGoogle();
  };

  const signOut = async () => {
    exitGuestMode();
    await authService.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        loading,
        signInWithGoogle,
        signOut,
        continueAsGuest,
        exitGuestMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
