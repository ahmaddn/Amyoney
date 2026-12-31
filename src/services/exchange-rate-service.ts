import AsyncStorage from '@react-native-async-storage/async-storage';

export type CurrencyCode = 'IDR' | 'USD' | 'EUR' | 'SGD' | 'JPY';

const RATES_STORAGE_KEY = '@amyoney_exchange_rates';
const RATES_TIMESTAMP_KEY = '@amyoney_exchange_rates_timestamp';

// Kurs hanya berasal dari cache hasil ambil data live. Tidak ada kurs karangan
// yang dipakai saat API gagal; bila kurs belum tersedia, nominal tetap ditampilkan dalam IDR.
const CURRENCY_CODES: CurrencyCode[] = ['IDR', 'USD', 'EUR', 'SGD', 'JPY'];

function isValidRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

let memoryRates: Partial<Record<CurrencyCode, number>> = { IDR: 1 };

export const exchangeRateService = {
  /**
   * Inisialisasi nilai tukar dari cache lokal
   */
  async initRates() {
    try {
      const cached = await AsyncStorage.getItem(RATES_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          const next: Partial<Record<CurrencyCode, number>> = { IDR: 1 };
          for (const code of CURRENCY_CODES) {
            if (code !== 'IDR' && isValidRate(parsed[code])) {
              next[code] = parsed[code];
            }
          }
          memoryRates = next;
        }
      }
      // Otomatis fetch pembaruan kurs live dari API publik
      this.fetchLiveRates().catch(() => {});
    } catch {
      // ignore
    }
  },

  /**
   * Ambil kurs nilai tukar live terbaru dari API publik (Frankfurter / Open Exchange)
   */
  async fetchLiveRates(): Promise<Partial<Record<CurrencyCode, number>>> {
    try {
      // Cek timestamp cache agar tidak spam API (update tiap 1 jam sekali)
      const lastFetchStr = await AsyncStorage.getItem(RATES_TIMESTAMP_KEY);
      const now = Date.now();
      if (lastFetchStr && now - parseInt(lastFetchStr, 10) < 60 * 60 * 1000) {
        return memoryRates;
      }

      // Mengambil kurs berbasis USD
      const response = await fetch('https://api.frankfurter.app/latest?from=USD&to=EUR,SGD,JPY,IDR');
      if (!response.ok) throw new Error('Failed to fetch live rates');
      const data = await response.json();

      if (data && data.rates && isValidRate(data.rates.IDR)) {
        const usdToIdr = data.rates.IDR;
        const updated: Partial<Record<CurrencyCode, number>> = {
          IDR: 1,
          USD: 1 / usdToIdr,
        };
        if (isValidRate(data.rates.EUR)) updated.EUR = data.rates.EUR / usdToIdr;
        if (isValidRate(data.rates.SGD)) updated.SGD = data.rates.SGD / usdToIdr;
        if (isValidRate(data.rates.JPY)) updated.JPY = data.rates.JPY / usdToIdr;

        memoryRates = updated;
        await AsyncStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(updated));
        await AsyncStorage.setItem(RATES_TIMESTAMP_KEY, String(now));
      }
    } catch {
      // Offline/gagal: pakai cache terakhir bila ada, tanpa kurs karangan.
    }
    return memoryRates;
  },

  /**
   * Apakah kurs untuk mata uang ini tersedia dari data live/cache.
   */
  hasRate(targetCurrency: CurrencyCode): boolean {
    return targetCurrency === 'IDR' || isValidRate(memoryRates[targetCurrency]);
  },

  /**
   * Dapatkan kurs saat ini dari memori. Null jika belum tersedia.
   */
  getRate(targetCurrency: CurrencyCode): number | null {
    if (targetCurrency === 'IDR') return 1;
    const rate = memoryRates[targetCurrency];
    return isValidRate(rate) ? rate : null;
  },

  /**
   * Konversi nominal dasar (IDR) ke mata uang target. Jika kurs belum tersedia,
   * kembalikan nominal asli (IDR) agar tidak menampilkan angka hasil kurs palsu.
   */
  convertFromIDR(amountInIDR: number, targetCurrency: CurrencyCode): number {
    if (targetCurrency === 'IDR') return amountInIDR;
    const rate = this.getRate(targetCurrency);
    return rate == null ? amountInIDR : amountInIDR * rate;
  },
};

// Auto init saat modul di-import
exchangeRateService.initRates().catch(() => {});

