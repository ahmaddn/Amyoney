import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Updates from 'expo-updates';

const FOREGROUND_CHECK_INTERVAL_MS = 15 * 60 * 1000;
// Jeda retry singkat saat internet belum tersedia (maksimal 3 kali).
const RETRY_DELAYS_MS = [3000, 6000, 12000];

const MODULE_LOADED_AT = Date.now();

// Penjaga tingkat modul agar pemeriksaan/unduhan tidak berjalan ganda
// walaupun provider sempat dirender ulang (mis. Fast Refresh).
let checkInFlight = false;
let downloadInFlight = false;
let updateAvailableThisSession = false;
let downloadedThisSession = false;
let lastSuccessfulCheckAt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryCount = 0;
const stateListeners = new Set<() => void>();

function notifyStateChange() {
  stateListeners.forEach((listener) => listener());
}

function updatesSupported() {
  // Pemeriksaan OTA hanya untuk build native (Android/iOS), bukan web.
  return Platform.OS !== 'web' && Boolean(Updates.isEnabled);
}

function clearRetryTimer() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetry() {
  // Di mode development pemeriksaan selalu ditolak, jadi jangan retry.
  if (__DEV__) return;
  if (retryCount >= RETRY_DELAYS_MS.length) return;
  const delay = RETRY_DELAYS_MS[retryCount];
  retryCount += 1;
  clearRetryTimer();
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void checkAndDownload('retry');
  }, delay);
}

async function checkAndDownload(source: 'startup' | 'foreground' | 'retry') {
  if (!updatesSupported()) return;
  if (checkInFlight || downloadInFlight || downloadedThisSession) return;

  checkInFlight = true;
  clearRetryTimer();
  const checkStartedAt = Date.now();
  console.log(
    `[OTA] check start (${source}) +${checkStartedAt - MODULE_LOADED_AT}ms sejak modul dimuat`
  );

  try {
    const check = await Updates.checkForUpdateAsync();
    const checkMs = Date.now() - checkStartedAt;
    lastSuccessfulCheckAt = Date.now();
    retryCount = 0;
    console.log(`[OTA] check selesai ${checkMs}ms available=${check.isAvailable}`);
    if (!check.isAvailable) return;

    // Umumkan lebih awal: UI bisa menampilkan "sedang mengunduh" sebelum unduhan selesai.
    updateAvailableThisSession = true;
    notifyStateChange();

    // Unduhan berjalan di latar belakang; UI tetap bisa dipakai.
    downloadInFlight = true;
    const downloadStartedAt = Date.now();
    try {
      const result = await Updates.fetchUpdateAsync();
      const downloadMs = Date.now() - downloadStartedAt;
      console.log(
        `[OTA] download selesai ${downloadMs}ms total=${Date.now() - checkStartedAt}ms rollback=${result.isRollBackToEmbedded}`
      );
      if (!result.isRollBackToEmbedded) {
        downloadedThisSession = true;
        notifyStateChange();
      }
    } finally {
      downloadInFlight = false;
    }
  } catch {
    // Offline, koneksi tidak stabil, mode development, atau server gagal:
    // coba lagi setelah jeda singkat tanpa mengganggu aplikasi.
    lastSuccessfulCheckAt = 0;
    scheduleRetry();
  } finally {
    checkInFlight = false;
  }
}

// Mulai pemeriksaan sedini mungkin: saat modul dievaluasi (sebelum React mount),
// tanpa menunggu splash, auth, tema, atau data pengguna.
if (updatesSupported()) {
  void checkAndDownload('startup');
}

interface UpdateContextType {
  updateAvailable: boolean;
  updateReady: boolean;
  isDownloading: boolean;
  isChecking: boolean;
  downloadProgress: number | null;
  isCriticalActivity: boolean;
  dismissUpdate: () => void;
  reloadAndApply: () => Promise<boolean>;
  beginCriticalActivity: () => () => void;
}

const updateContextDefault: UpdateContextType = {
  updateAvailable: false,
  updateReady: false,
  isDownloading: false,
  isChecking: false,
  downloadProgress: null,
  isCriticalActivity: false,
  dismissUpdate: () => {},
  reloadAndApply: async () => false,
  beginCriticalActivity: () => () => {},
};

const UpdateContext = createContext<UpdateContextType>(updateContextDefault);

export function UpdateProvider({ children }: { children: React.ReactNode }) {
  const { isUpdatePending, isUpdateAvailable, isDownloading, isChecking, downloadProgress } =
    Updates.useUpdates();
  const [sessionState, setSessionState] = useState(() => ({
    available: updateAvailableThisSession,
    downloaded: downloadedThisSession,
  }));
  const [dismissed, setDismissed] = useState(false);
  const [criticalCount, setCriticalCount] = useState(0);

  const mountedRef = useRef(true);
  const criticalCountRef = useRef(0);

  useEffect(() => {
    const sync = () =>
      setSessionState({
        available: updateAvailableThisSession,
        downloaded: downloadedThisSession,
      });
    stateListeners.add(sync);
    sync();
    return () => {
      stateListeners.delete(sync);
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const latestAvailable =
    isUpdateAvailable || isUpdatePending || sessionState.available || sessionState.downloaded;
  const latestDownloaded = isUpdatePending || sessionState.downloaded;

  const updateReady = latestDownloaded && !dismissed;
  const updateAvailable = latestAvailable && !dismissed;

  // Periksa ulang saat aplikasi kembali ke foreground, maksimal sekali per 15 menit
  // setelah pemeriksaan berhasil. Pemeriksaan startup sudah dimulai di atas.
  useEffect(() => {
    if (!updatesSupported()) return;

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (Date.now() - lastSuccessfulCheckAt < FOREGROUND_CHECK_INTERVAL_MS) return;
      checkAndDownload('foreground');
    });

    return () => {
      subscription.remove();
      clearRetryTimer();
    };
  }, []);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  const reloadAndApply = useCallback(async () => {
    if (!updatesSupported()) return false;
    // Jangan pernah reload saat ada transaksi / formulir yang sedang diproses.
    if (criticalCountRef.current > 0) return false;
    try {
      await Updates.reloadAsync();
      return true;
    } catch {
      return false;
    }
  }, []);

  const beginCriticalActivity = useCallback(() => {
    criticalCountRef.current += 1;
    setCriticalCount(criticalCountRef.current);

    let released = false;
    return () => {
      if (released) return;
      released = true;
      criticalCountRef.current = Math.max(0, criticalCountRef.current - 1);
      if (mountedRef.current) {
        setCriticalCount(criticalCountRef.current);
      }
    };
  }, []);

  const value = useMemo<UpdateContextType>(
    () => ({
      updateAvailable,
      updateReady,
      isDownloading: Boolean(isDownloading) || (sessionState.available && !sessionState.downloaded),
      isChecking: Boolean(isChecking),
      downloadProgress: typeof downloadProgress === 'number' ? downloadProgress : null,
      isCriticalActivity: criticalCount > 0,
      dismissUpdate,
      reloadAndApply,
      beginCriticalActivity,
    }),
    [
      updateAvailable,
      updateReady,
      isDownloading,
      isChecking,
      downloadProgress,
      sessionState.available,
      sessionState.downloaded,
      criticalCount,
      dismissUpdate,
      reloadAndApply,
      beginCriticalActivity,
    ]
  );

  return <UpdateContext.Provider value={value}>{children}</UpdateContext.Provider>;
}

export function useAppUpdate() {
  return useContext(UpdateContext);
}
