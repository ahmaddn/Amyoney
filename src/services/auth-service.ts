import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { auth } from './firebase';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const authService = {
  subscribeAuth(callback: (user: User | null) => void) {
    // Pada web, periksa apakah pengguna baru saja kembali dari alur signInWithRedirect
    if (typeof window !== 'undefined' && window.document) {
      getRedirectResult(auth).catch(() => {
        // Abaikan error jika bukan redirect flow
      });
    }
    return onAuthStateChanged(auth, callback);
  },

  getCurrentUser(): User | null {
    return auth.currentUser;
  },

  async signUp(email: string, pass: string): Promise<User> {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    return cred.user;
  },

  async signIn(email: string, pass: string): Promise<User> {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
    return cred.user;
  },

  async signInWithGoogle(): Promise<User | void> {
    if (typeof window === 'undefined' || !window.document) {
      throw new Error(
        'Login Google via popup/redirect hanya didukung pada Web. Di Android/iOS silakan gunakan Masuk dengan Email & Password atau Masuk sebagai Tamu.'
      );
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err: any) {
      // Jika popup diblokir oleh browser atau terputus komunikasi lintas domain (COOP/privacy isolation),
      // otomatis beralih ke alur redirect halaman penuh yang 100% aman dan tidak terpengaruh blokir popup.
      if (
        err?.code === 'auth/popup-closed-by-user' ||
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/cancelled-popup-request'
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw err;
    }
  },

  async signInWithGoogleIdToken(idToken: string): Promise<User> {
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    return cred.user;
  },

  async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  },
};
