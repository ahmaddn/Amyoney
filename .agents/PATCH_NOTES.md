# Amyoney Changelog & Patch Notes

Dokumentasi riwayat pembaruan sistem dan perubahan aplikasi Amyoney.

## [1.6.11] - 25 Desember 2026

### Splash Screen Pertama Mengikuti Tema Terpilih (Android)
- **Akar Masalah**: Pada Android 12+, splash sistem memakai tema **activity target**, bukan tema `activity-alias`. Semua alias ikon dinamis masih menunjuk ke `.MainActivity` yang bertema Emerald Forest, sehingga `android:theme` pada alias diabaikan.
- **Plugin (`plugins/with-preset-splash-screen.js`)**: Menambahkan subclass activity per preset (`MainActivitySapphire`, `MainActivityObsidian`, `MainActivityTerracotta`) dengan tema splash masing-masing, membuat `MainActivity` menjadi `open`, mendaftarkan subclass di manifest, dan mengarahkan tiap alias ikon dinamis ke subclass bertema presetnya. Alias default tetap ke `MainActivity` (Forest).
- **Mekanisme Persisten**: Status alias yang aktif disimpan oleh PackageManager Android (lewat `@bsky.app/expo-dynamic-app-icon` saat `syncAppIconToPreset` dipanggil di `theme-context.tsx`). Status ini terbaca sistem sebelum aplikasi berjalan dan bertahan setelah restart.
- **Keterbatasan**: Splash sistem tidak bisa membaca AsyncStorage sebelum proses jalan; peluncuran langsung ke `MainActivity` (deep link/notifikasi) tetap memakai tema Forest; mode terang/gelap splash mengikuti sistem Android, bukan mode paksa aplikasi. Perubahan native ini butuh EAS Build baru, bukan OTA.

## [1.6.10] - 25 Desember 2026

### Deteksi Pembaruan EAS Update Lebih Cepat
- **Akar Masalah**: `src/context/update-context.tsx` menunda pemeriksaan 2,5 detik lewat `setTimeout`, baru memeriksa setelah React mount, dan `UpdateBanner` baru tampil setelah `fetchUpdateAsync()` selesai, sehingga total jeda ~10 detik. Tidak ada retry otomatis saat jaringan gagal (hanya menunggu foreground berikutnya).
- **Mulai Sedini Mungkin (`src/context/update-context.tsx`)**: Pemeriksaan `checkForUpdateAsync()` dijalankan saat modul dievaluasi (sebelum React mount), tanpa timer startup. Begitu update tersedia, `fetchUpdateAsync()` langsung dijalankan. Penjaga `checkInFlight`/`downloadInFlight` mencegah cek dan unduhan ganda.
- **Retry Jaringan (`src/context/update-context.tsx`)**: Kegagalan cek/unduh dijadwalkan ulang dengan jeda 3, 6, dan 12 detik (maksimal 3 kali, hanya build non-development), dan pemeriksaan foreground tetap dibatasi sekali per 15 menit. Tidak ada perubahan pada transaksi, autentikasi, Firestore, ikon dinamis, atau splash screen.
- **Pemberitahuan Lebih Awal (`src/components/update-banner.tsx`)**: Banner tampil segera setelah versi baru diketahui dengan status mengunduh dan progres, lalu tombol "Pasang Sekarang" aktif setelah unduhan selesai.
- **Pengukuran**: Log `[OTA]` mencatat waktu mulai cek sejak modul dimuat, durasi cek, dan durasi unduhan terpisah di logcat. Perubahan hanya JS, jadi tidak perlu build APK ulang.

## [1.6.9] - 25 Desember 2026

### Pembersihan Data Dummy yang Tersimpan
- **Penyimpanan Web (`src/db/database.web.ts`)**: Pembersihan data contoh kini juga berjalan pada penyimpanan web versi baru, bukan hanya versi lama. Transaksi dummy "Makan Siang" dan "Ongkos Transport", saldo awal palsu dompet seed, target tabungan contoh, dan hutang contoh dihapus otomatis saat data dimuat; transaksi asli tetap aman.
- **Cloud Firestore (`src/services/firestore-service.ts`, `src/context/money-context.tsx`)**: Saat login, dokumen transaksi, target tabungan, dan hutang contoh dengan ID serta isi yang persis sama dihapus dari akun pengguna.

## [1.6.8] - 25 Desember 2026

### Ikon Kalender & Header Pagu Responsif
- **Pagu Anggaran (`src/components/tabs/budget-tab.tsx`)**: Emoji 📅 pada baris tanggal periode kartu pagu aktif diganti ikon `calendar-outline` dari Ionicons, dengan baris baru `planDatesRow` agar ikon dan teks sejajar.
- **Header Kategori (`src/components/tabs/budget-tab.tsx`)**: Kolom teks header diberi `sectionHeaderText` (`flex: 1`, `minWidth: 0`), `sectionHeaderRow` diberi `gap: 8`, dan tombol "Atur Alokasi" diberi `flexShrink: 0` agar tombol tidak terpotong di layar ponsel sempit.

## [1.6.7] - 24 Desember 2026

### Pembersihan Data Contoh & Isolasi Akun
- **Hapus Seed Demo Web (`src/db/database.web.ts`)**: Menghapus saldo contoh (Rp 500.000/Rp 4.500.000/Rp 350.000), transaksi palsu (Makan Siang, Ongkos Transport), target tabungan contoh, dan hutang contoh. Pengguna baru hanya mendapat kategori default dengan pagu 0. Data demo di penyimpanan web lama dibersihkan otomatis tanpa menghapus transaksi asli; saldo awal palsu dompet seed dikoreksi.
- **SQLite (`src/db/database.ts`)**: Tidak lagi membuat dompet contoh (`w_cash`, `w_bank`, `w_ewallet`), transaksi, atau anggaran. Dompet seed lama yang saldo 0 dan tidak punya transaksi dihapus; dompet dengan saldo atau transaksi nyata dipertahankan.
- **Pagu Anggaran (`src/components/tabs/budget-tab.tsx`)**: Menghapus pembuatan otomatis anggaran Rp 3.000.000 dan prefill 3 juta di formulir; menambah empty state untuk anggaran aktif, riwayat, dan laporan.
- **Pindai Struk (`src/services/receipt-scanner-service.ts`)**: Menghapus simulasi struk MINIMARKET AMANAH Rp 92.000 dan fallback Rp 50.000. Tanpa mesin OCR, aplikasi menampilkan pesan agar nominal diisi manual.
- **Isolasi Pengguna (`src/context/money-context.tsx`, `src/context/auth-context.tsx`, `src/db/*`, `src/services/firestore-service.ts`, `src/services/sync.ts`)**: Database lokal dipisah per akun (`amyoney_user_<uid>.db`) dan per kunci localStorage; target tabungan serta buku hutang kini tersimpan ke sub-koleksi Firestore milik akun. Sinkronisasi otomatis data lokal ke akun saat login dihapus agar data tamu/akun lain tidak tercampur. Tabungan & hutang lokal lama dimigrasikan sekali ke akun yang login.
- **Empty State (`overview-tab`, `savings-debts-tab`, `add-transaction-modal`, `budget-tab`)**: Menampilkan pesan kosong yang jelas dan panduan menambah rekening/target/hutang.
- **Kurs (`src/services/exchange-rate-service.ts`, `src/utils/format.ts`)**: Menghapus kurs statis karangan. Hanya kurs live/cache yang dipakai; jika tidak tersedia, nominal ditampilkan dalam IDR.
- **Firestore (`src/services/firestore-service.ts`)**: `seedInitialUserData` diganti `ensureDefaultCategories` yang hanya membuat kategori default, tanpa dompet atau saldo.

## [1.6.6] - 24 Desember 2026

### Splash Screen Sistem Mengikuti Tema
- **Akar Masalah**: `expo-splash-screen` membuat `Theme.App.SplashScreen` statis (`#D8F3E5` terang / `#09231B` gelap, logo Forest). Activity-alias ikon dinamis tidak punya tema sendiri, jadi System Splash Android selalu memakai tampilan Forest.
- **Plugin (`plugins/with-preset-splash-screen.js`, `app.json`)**: Menambahkan tema splash per preset (`Theme.App.SplashScreen.Sapphire/Obsidian/Terracotta`), warna latar terang/gelap per preset, dan logo splash per preset dari `assets/images/icon-<preset>.png`. Tema dipasang ke activity-alias yang sesuai di manifest, sehingga alias aktif menentukan tampilan System Splash.
- **Transisi**: Logo dan ukuran splash preset sama dengan splash Forest, jadi peralihan ke overlay bertema yang sudah ada tidak berubah desainnya.
- **Batasan**: Mode terang/gelap System Splash mengikuti pengaturan sistem Android (resource day/night), sedangkan mode tema aplikasi tetap diatur di Pengaturan. Perubahan native ini butuh EAS Build baru, bukan OTA.

## [1.6.5] - 24 Desember 2026

### Ikon Aplikasi Mengikuti Warna Tema
- **Plugin (`app.json`, `@bsky.app/expo-dynamic-app-icon`)**: Menambahkan ikon alternatif adaptif Android dan ikon iOS per preset (sapphire, obsidian, terracotta); forest menjadi ikon utama build. `android.adaptiveIcon` kini memakai lambang Amyoney transparan, bukan aset bawaan Expo. `versionCode` naik ke 7, `runtimeVersion` tetap 1.3.0.
- **Aset Ikon (`assets/images/app-icons/`, `scripts/generate-theme-icons.mjs`)**: Membuat layer depan transparan, layer monokrom, dan ikon penuh 1024px per preset dari lambang resmi Amyoney; latar gelap dan titik aksen per tema agar terbaca di mode terang dan gelap.
- **Sinkronisasi Tema (`src/utils/app-icon.ts`, `src/context/theme-context.tsx`)**: Setelah tema tersimpan dimuat dan setiap preset diganti, ikon disamakan lewat `setAppIconAsync`/`resetAppIconAsync` (hanya Android/iOS native, error di Expo Go diabaikan).
- **Keterangan Pengaturan (`src/components/tabs/settings-tab.tsx`)**: Menambahkan catatan bahwa ikon layar utama ikut warna aksen dan berganti setelah aplikasi ditutup (perilaku activity-alias Android).
- **Batasan**: Perubahan ikon adalah konfigurasi native; perlu build baru. OTA hanya membawa kode JS dan catatan pembaruan.

## [1.6.4] - 24 Desember 2026

### Audit Bug & Perbaikan Stabilitas
- **Penyimpanan Web (`src/db/database.web.ts`)**: Data disimpan ke localStorage dan tidak lagi di-seed ulang oleh getter (mencegah data pengguna tertimpa saat daftar kosong).
- **Tanggal Lokal (`src/utils/format.ts`, `add-transaction-modal.tsx`, `transactions-tab.tsx`, `receipt-scanner-service.ts`, `budget-tab.tsx`, `database.web.ts`)**: Menghapus pemakaian `toISOString()` untuk tanggal transaksi; memakai `getTodayDateString`, `parseLocalDate`, dan `isValidDateValue`.
- **Statistik (`stats-tab.tsx`)**: Komposisi pengeluaran per kategori kini dibatasi bulan berjalan agar persentase sesuai total bulanan.
- **Pagu Anggaran (`budget-tab.tsx`)**: `calculatePlanMetrics` memakai `computeBudgetMetrics` bersama; status dan sisa hari memakai `deriveBudgetStatus` dan `getBudgetRemainingDays`; validasi tanggal memakai `validateBudgetDates`.
- **Firestore (`firestore-service.ts`)**: Penyesuaian saldo transaksi memakai `increment` untuk mencegah race condition saldo.
- **Validasi (`money-context.tsx`)**: `addTransaction` menolak nominal tidak valid dan transfer tanpa dompet tujuan yang sah.
- **SQLite (`database.ts`)**: Kolom `isActive` dompet kini ikut disimpan pada tambah/ubah dompet; migrasi kolom dipindah ke `initDatabase`.
- **Auth Mobile (`auth-context.tsx`)**: Sesi tamu disimpan via AsyncStorage (bukan `window.localStorage`), dan sinkronisasi cloud tidak lagi menahan loading aplikasi.
- **Form Transaksi (`add-transaction-modal.tsx`)**: State dompet/kategori efektif diturunkan tanpa `setState` di effect; error lint react-hooks di file ini hilang.

## [1.6.3] - 24 Desember 2026

### Pembaruan Latar Belakang Tanpa Gangguan (EAS Update)
- **Konfigurasi (`app.json`)**: Menambahkan blok `updates` (URL EAS Update proyek, `enabled: true`, `checkAutomatically: "NEVER"`, `fallbackToCacheTimeout: 0`) agar pemeriksaan dan unduhan diatur penuh oleh aplikasi tanpa menahan startup.
- **Manajer Pembaruan (`src/context/update-context.tsx`)**: Memeriksa pembaruan 2,5 detik setelah aplikasi dibuka dan saat kembali ke foreground (maksimal sekali per 15 menit). Bila tersedia, unduhan berjalan di latar belakang lewat `checkForUpdateAsync()` dan `fetchUpdateAsync()`. Semua error jaringan diabaikan.
- **Notifikasi Tidak Memblokir (`src/components/update-banner.tsx`)**: Kartu kecil di atas bilah tab dengan tombol "Pasang Sekarang" (`reloadAsync()`) dan "Nanti". Mengikuti tema aktif dan hanya muncul sekali per sesi. Bila "Nanti" dipilih, pembaruan terpasang saat aplikasi dibuka berikutnya.
- **Proteksi Aktivitas Penting (`src/app/index.tsx`)**: Banner disembunyikan saat modal/formulir terbuka dan saat transaksi sedang disimpan (`beginCriticalActivity`), sehingga aplikasi tidak dimuat ulang di tengah proses.
- **Batasan Native**: Pembaruan OTA hanya untuk JS/aset yang kompatibel dengan `runtimeVersion` (`appVersion` + channel EAS). Perubahan native tetap butuh build baru dari toko aplikasi.

## [1.6.2] - 24 Desember 2026

### Sinkronisasi Tema, Logo & Splash Screen Mobile
- **Akar Masalah**: `AnimatedSplashOverlay` menahan splash native sampai `authLoading` selesai, sehingga pengguna mobile selalu melihat splash native statis (hijau Forest) sebelum splash bertema tampil. Beberapa komponen juga masih memakai warna hex tetap.
- **Splash Native & Overlay Mobile (`src/components/animated-icon.tsx`, `src/app/_layout.tsx`)**: Splash native dilepas segera setelah `isThemeLoaded` dan overlay bertema selesai tergambar; overlay tetap tampil sampai aplikasi siap, baru dipudarkan. Overlay bertema kini dirender di atas Stack.
- **Konfigurasi Splash Native (`app.json`)**: Varian terang `#D8F3E5` dan gelap `#09231B` dengan `imageWidth: 88` agar ukuran logo sama dengan overlay.
- **Komponen Ikut Tema**: Tema navigasi Expo Router, status bar, latar jendela root (`SystemUI`), latar halaman utama, dan bilah tab bawah memakai token warna preset aktif.
- **Web Tidak Berubah**: Perilaku splash web (`animated-icon.web.tsx` dan `+html.tsx`) tidak diubah.

## [1.6.1] - 24 Desember 2026

### Logo & Splash Screen Dinamis Mengikuti Tema & Perbaikan Bundling Android
- **Logo Preset Resmi (`src/constants/brand-icons.ts`)**: Memperbaiki kegagalan bundling Metro/EAS Update (`Unable to resolve "@/assets/images/logo.svg"`) dengan memetakan seluruh preset tema (`forest`, `sapphire`, `obsidian`, `terracotta`) ke aset PNG resmi yang sudah ada di `assets/images/icon-*.png`.
- **Kompatibilitas Native Android/iOS & Web**: Menghapus `tintColor` pada komponen `<Image>` di `animated-icon.tsx`, `animated-icon.web.tsx`, dan `auth.tsx` agar ikon PNG penuh warna tidak tertimpa warna solid, serta memastikan rendering aman di Android tanpa memerlukan SVG transformer.
- **Perbaikan Typecheck `budget-tab.tsx`**: Menambahkan penanganan status `'archived'` pada `getStatusBadge` agar `tsc --noEmit` lolos tanpa error.
- **Transisi Tanpa Kedip & Persistensi Tema**: Tema tersimpan dibaca sebelum React render melalui `+html.tsx` boot script dan tetap tersimpan di AsyncStorage.

## [1.6.0] - 27 November 2026

### Pagu Anggaran Fleksibel Independen, Riwayat & Laporan Selisih
- **Akar Masalah**:
  - Pengaturan pagu sebelumnya hanya disimpan di AsyncStorage berbasis key statis tunggal dan alokasi kategori terikat ke `category.monthlyBudget` tanpa relasi tanggal/periode. Akibatnya, perubahan pagu rentan tidak tersimpan atau hilang saat berpindah tab, serta tidak memungkinkan variasi nominal anggaran antarperiode.
  - Tampilan daftar kategori menampilkan seluruh kategori belanja sekaligus, termasuk kategori yang belum dialokasikan, sehingga daftar menjadi panjang dan kurang fokus.
- **Perbaikan & Fitur Baru**:
  - **Penyimpanan Permanen & Multi-Periode (`src/db/database.ts` & `src/services/firestore-service.ts`)**:
    - Dibuat tabel database `budget_plans` di SQLite dan sub-koleksi sinkronisasi Cloud Firestore.
    - Setiap periode anggaran memiliki entitas tersendiri (`BudgetPlan`), berisi: nama anggaran, tipe periode (`monthly`, `weekly`, `custom`), rentang tanggal mulai-selesai, total nominal anggaran, durasi hari, dan alokasi per kategori (`allocations: { [categoryId]: number }`).
    - Periode baru tidak pernah menimpa riwayat anggaran sebelumnya.
  - **Urutan Kategori Pagu Anggaran Berprioritas**:
    - Hanya kategori yang memiliki pagu yang ditampilkan di daftar utama.
    - Kategori otomatis diurutkan dari nominal alokasi pagu terbesar ke terkecil di posisi paling atas.
  - **Periode Fleksibel & Kustom**:
    - Pengguna dapat memilih periode Bulanan, Mingguan (rentang beberapa minggu), atau Tanggal Kustom dengan nama yang dipersonalisasi.
    - Validasi tanggal selesai tidak boleh lebih awal dari tanggal mulai dan nominal tidak boleh negatif.
  - **Riwayat Anggaran & Detail**:
    - Sub-tab Riwayat menampilkan kartu semua anggaran yang pernah dibuat dengan indikator status: `Aktif` (hijau), `Selesai` (abu-abu), dan `Belum Mulai` (aksen pemasukan).
    - Memuat informasi nama anggaran, periode tanggal, total pagu, pengeluaran aktual, dan sisa anggaran.
    - Tersedia modal rincian detail per riwayat anggaran dan tombol untuk mengaktifkan kembali anggaran.
  - **Laporan Selisih Anggaran (Lebih atau Minus)**:
    - Sub-tab Laporan Selisih menghitung `Sisa = Pagu - Pengeluaran`.
    - Kartu indikator status visual: Aman (Hijau), Siaga (Kuning jika penggunaan >= 80%), dan Minus / Defisit (Merah).
    - Metrik perbandingan: Total Pagu, Pengeluaran Aktual, Sisa/Selisih (+/-), Rasio Persentase Terpakai.
    - Rincian tabel selisih per kategori dengan status progress bar dan tag status (Sisa Aman / Lewat Pagu).
  - **Antarmuka & UX Responsif (`src/components/tabs/budget-tab.tsx`)**:
    - 3 sub-tab navigasi intuitif: "Anggaran Aktif", "Riwayat", dan "Laporan Selisih".
    - Tombol "+ Buat Anggaran Baru" yang mudah diakses di bagian atas.
    - Modal interaktif untuk membuat/mengedit anggaran, mengatur alokasi kategori, dan date picker modal terintegrasi.

---

## [1.5.2] - 26 November 2026

### Splash Tanpa Warna Tema yang Salah
- **Akar masalah**:
  - Splash native (`expo-splash-screen` di `app.json`) digambar OS sebelum JavaScript berjalan, jadi tidak bisa membaca tema/preset dari AsyncStorage. Blok `dark` pada konfigurasi mengikuti mode gelap **sistem**, bukan tema aplikasi, sehingga tema terang di ponsel bermode gelap menampilkan splash gelap.
  - Konfigurasi splash adalah aset build: perubahan `app.json` tidak bisa dikirim lewat EAS OTA, itulah sebabnya percobaan sebelumnya (patch 1.4.9) tidak terlihat di perangkat.
  - Di web, root HTML tidak punya warna latar dan `ThemeProvider` baru membaca tema setelah render pertama, sehingga sempat muncul layar putih lalu hijau bawaan sebelum tema pilihan pengguna.
- **Perbaikan**:
  - `app.json`: splash statis disatukan (tanpa varian `dark`) dengan latar `#133E2D` (sama dengan warna tile `icon.png`) di `imageWidth: 120`, sehingga splash hanya tampil sebagai lambang aplikasi tanpa mengklaim tema tertentu.
  - `src/app/+html.tsx` (baru): root HTML menyuntik `<style>` latar dan `meta[name=theme-color]` dari tema tersimpan sebelum frame pertama dilukis, plus `div#amyoney-boot-splash` yang menutupi HTML pratinjau (yang selalu bertema bawaan) sampai React siap. Fallback forest dipakai bila JavaScript mati.
  - `src/components/animated-icon.web.tsx`: penutup `#amyoney-boot-splash` dilepas setelah `isThemeLoaded` dan splash bertema tergambar (dengan batas waktu 1,5 detik sebagai pengaman).
  - `src/constants/brand-icons.ts` (baru): peta lambang per preset; dipakai `animated-icon.tsx`, `animated-icon.web.tsx`, dan `auth.tsx` agar logo mengikuti tema, bukan selalu `icon.png`.
  - `src/context/theme-context.tsx`: sempat dicoba membaca preferensi sinkron di modul, tetapi itu memicu hydration mismatch (React #418) di web karena HTML pratinjau selalu bertema bawaan. Pembacaan tetap asinkron dan kedipan ditutup oleh `#amyoney-boot-splash`.
- **Catatan**: warna splash sistem tetap hanya berubah lewat build native baru; OTA hanya mengirim bagian JavaScript/HTML-nya.

---

## [1.5.1] - 26 November 2026

### Pilihan Warna Aksen Sejajar di Pengaturan
- **Dua Kolom Rata**:
  - `presetGrid` di `src/components/tabs/settings-tab.tsx` memakai `flexWrap` dengan kartu selebar isinya, sehingga baris kedua (`Midnight Obsidian`, `Nordic Terracotta`) lebih lebar dan tepi kanan tidak lurus.
  - Di bawah lebar 480px, kartu kini memakai `presetBtnCompact` (`flexBasis: '40%'` + `flexGrow: 1`), jadi susunannya dua baris dua kolom dengan lebar identik dan mengisi penuh grid.
- **Nama Warna Satu Baris**:
  - Label diberi `numberOfLines={1}`, `flexShrink: 1`, `adjustsFontSizeToFit`, dan `minimumFontScale={0.85}` agar `Midnight Obsidian` tidak terpotong di ponsel sempit (penyesuaian ukuran huruf hanya berlaku di iOS/Android).
  - Jarak ikon-ke-teks 6px dan padding horizontal 10px, dengan isi kartu di tengah.
- **Layar Lebar Tidak Berubah**: mulai 480px kartu kembali selebar isinya.

---

## [1.5.0] - 26 November 2026

### Aksi Cepat Beranda Rapi di Layar Ponsel
- **Dua Kolom Sejajar**:
  - Deretan tombol aksi cepat di `src/components/tabs/overview-tab.tsx` sebelumnya memakai `flexWrap` dengan lebar mengikuti isi, sehingga di layar ponsel baris pertama dan kedua punya lebar berbeda dan tepi kanan bergerigi.
  - Keempat tombol kini memakai `flexBasis: '40%'` dengan `flexGrow: 1` di bawah lebar 560px, jadi susunannya dua baris dua kolom dengan lebar identik dan memenuhi lebar kontainer.
- **Label Satu Baris**:
  - Setiap label diberi `numberOfLines={1}` dan `flexShrink: 1`, sehingga teks tidak turun baris di layar sempit.
  - Isi tombol (ikon dan teks) dirapatkan ke tengah lewat `justifyContent: 'center'`, jarak ikon-ke-teks 6px, dan padding horizontal 10px agar `Pindai Struk` tetap utuh pada layar 320px.
- **Layar Lebar Tidak Berubah**:
  - Mulai lebar 560px, tombol kembali ke lebar isi dan menyusun diri dalam satu baris seperti sebelumnya.

---

## [1.4.9] - 26 November 2026

### Splash Screen Mengikuti Tema Terang & Gelap
- **Splash Native Punya Varian Gelap**:
  - Plugin `expo-splash-screen` di `app.json` kini memakai `backgroundColor` `#D8F3E5` (nilai `lightHeroBg` preset Emerald Forest) dan blok `dark` dengan `#09231B` (nilai `darkHeroBg` preset yang sama), menggantikan `#173D32` yang dipakai untuk semua kondisi.
  - `imageWidth` diturunkan dari `120` ke `88` agar ukuran logo splash native sama dengan logo overlay bertema (`splashLogo` 88px).
  - Varian gelap terverifikasi lewat `npx expo config --type introspect`: Android menghasilkan `values-night/colors.xml` (`splashscreen_background` `#09231B`) dan iOS menghasilkan colorset dengan appearance `dark`.
- **Transisi ke Splash Bertema Tanpa Kedip**:
  - `src/components/animated-icon.tsx` menunggu `isThemeLoaded` dan `onLayout` overlay sebelum memanggil `SplashScreen.hideAsync()`, sehingga splash native tidak dilepas saat overlay masih memakai warna tema bawaan.
  - Warna root window (`SystemUI.setBackgroundColorAsync`) dan latar overlay/gradien diisi `colors.heroBg` dari tema aktif, jadi tidak ada layar putih atau hitam di sela pergantian.
  - iOS memakai `SplashScreen.setOptions({ fade: true, duration: 200 })` agar peralihan ke overlay bertema tidak menghentak.
  - Efek web sebelumnya memanggil `setState` langsung di dalam effect (error `react-hooks/set-state-in-effect`); pemanggilan itu dipindah ke `setTimeout` yang tetap dibersihkan saat unmount.
- **Batasan Native**: splash native dibuat saat build dan hanya bisa membedakan mode terang/gelap sistem, bukan preset pilihan pengguna di menu Pengaturan. Preset (Forest, Sapphire, Obsidian, Terracotta) diterapkan oleh overlay splash aplikasi setelah JS berjalan. Perubahan warna splash native hanya berlaku pada build APK/IPA baru, bukan lewat OTA.

---

## [1.4.8] - 26 November 2026

### Formulir Pagu Tidak Tertutup Keyboard
- **Bottom Sheet Ikut Naik**:
  - `src/components/tabs/budget-tab.tsx` kini membungkus modal **Atur Pagu Kategori** dan **Atur Target Pagu** dengan `KeyboardAvoidingView` (`behavior="padding"`). Saat keyboard terbuka di HP, sheet bergeser ke atas sehingga kolom isian dan tombol Simpan tetap terlihat.
  - `modalScrollBody` diberi `flexShrink: 1` agar daftar isian menyesuaikan sisa ruang layar dan tidak terpotong saat keyboard tampil.

---

## [1.4.7] - 26 November 2026

### Pagu Anggaran Mulai dari Kosong
- **Tanpa Nominal Bawaan**:
  - `targetOverallBudget` di `src/components/tabs/budget-tab.tsx` sebelumnya diisi `3000000` dan input modalnya diisi `'3000000'`, sehingga target pagu langsung tampil 3 juta saat halaman dibuka. Keduanya kini mulai dari `0` dan string kosong.
  - Periode `budgetDurationDays` juga tidak lagi diisi `30` di awal. Tombol menampilkan `Atur` sampai periode benar-benar diisi.
- **Formulir Benar-Benar Kosong**:
  - Input nominal, persentase, dan periode di modal **Atur Target Pagu** serta **Atur Pagu Kategori** kini dibuka dalam keadaan kosong.
  - `handleOpenEdit` tidak lagi memasang persentase `10` untuk kategori yang belum punya pagu.
  - Tanggal mulai dan selesai tidak lagi otomatis diisi tanggal 1 dan akhir bulan berjalan, tetapi menampilkan `Pilih tanggal` sampai pengguna memilihnya di kalender.
  - Simpan hanya berjalan bila periode hari atau rentang tanggal sudah diisi, sehingga tidak ada nilai pengganti 30 hari yang dipakai diam-diam.
- **Seeder Pagu Dinonaktifkan**:
  - `defaultBudget` dihapus dari `src/constants/default-categories.ts`, sehingga `seedDefaultData` (SQLite), `seedDefaultDataInMemory` (web), dan `seedInitialUserData` (Firestore) tidak lagi menulis pagu contoh ke kategori.
  - Seluruh kategori awal kini tersimpan dengan `monthlyBudget: 0`. Data master kategori tetap dibuat, dan pagu yang sudah diubah pengguna tidak disentuh.

---

## [1.4.6] - 26 November 2026

### Versi Aplikasi Ikut Terbarui Otomatis
- **Nomor Versi Tidak Lagi Ditulis Manual**:
  - Baris **Versi Aplikasi** di `src/components/tabs/settings-tab.tsx` sebelumnya memakai teks tetap `1.3.8 (EAS Preview)` sehingga ketinggalan dari Patch Notes.
  - Kini nilainya diambil dari `APP_PATCH_NOTES[0].version`, jadi setiap entri Patch Notes baru langsung mengubah nomor versi yang tampil.
- **Label Channel Ikut Menyesuaikan**:
  - Keterangan di belakang versi dibaca dari `Updates.channel` (`expo-updates`): channel `preview` tampil sebagai `EAS Preview`, channel lain mengikuti namanya, dan tanpa channel tampil `Development` (atau `Web` di web).

---

## [1.4.5] - 26 November 2026

### Daftar Sumber Dana Lebih Rapi
- **Satu Dompet Satu Baris**:
  - Pilihan dompet / rekening pada modal **Atur Target Pagu** kini memakai daftar baris penuh (`walletChipList`), bukan chip dengan lebar berbeda-beda yang membuat baris terlihat berselang-seling.
  - Nama dompet berada di kiri (terpotong rapi dengan elipsis bila panjang) dan nominal sejajar di kanan, sehingga mudah dibandingkan.
- **Ukuran Seragam**:
  - Semua baris memakai `paddingVertical: 10`, `borderRadius: 10`, `gap: 12`, dan lebar penuh, jadi tinggi dan jaraknya konsisten.

---

## [1.4.4] - 26 November 2026

### Chip Sumber Dana Tidak Terpotong Lagi
- **Baris Chip Rapi di Atur Target Pagu**:
  - Baris pilihan dompet / rekening pada modal **Atur Target Pagu** sebelumnya memakai `ScrollView` horizontal, sehingga chip terakhir terpotong di tepi kanan.
  - Diganti dengan `View` ber-`flexWrap`, `gap: 8`, dan `maxWidth: '100%'` per chip, jadi chip turun ke baris berikutnya bila tidak muat.
- **Nama Dompet Panjang Tetap Terbaca**:
  - Teks chip diberi `flexShrink: 1` agar mengikuti lebar modal dan nominal tidak terpotong di layar sempit.

---

## [1.4.3] - 26 November 2026

### Pemilih Tanggal Kalender di Atur Target Pagu
- **Tanggal Mulai & Selesai Kini Pakai Kalender**:
  - Kolom teks manual `YYYY-MM-DD` pada mode **Rentang Kalender** diganti komponen `DatePickerModal` (`src/components/money/date-picker-modal.tsx`).
  - Ketuk kolom tanggal, lalu pilih hari pada kalender. Kalender dimulai Senin dengan tombol navigasi bulan dan pintasan **Hari Ini**.
- **Format Tanggal Lebih Mudah Dibaca**:
  - Tanggal tampil sebagai `dd/mm/yyyy` disertai ikon kalender, menggantikan format database pada input native.
- **Rentang Selalu Masuk Akal**:
  - Bila tanggal mulai dipilih melewati tanggal selesai, tanggal selesai ikut menyesuaikan, dan sebaliknya, sehingga periode tidak pernah terbalik.
- **Tanpa Modul Native Baru**:
  - Kalender dibuat murni dengan React Native sehingga tetap bisa dikirim lewat EAS Update tanpa perlu build ulang.

---

## [1.4.2] - 26 November 2026

### Transisi Menu Tambah Lebih Tenang
- **Hilangkan Efek Memantul**:
  - Menu aksi cepat (`QuickActionMenu`) sebelumnya memakai `SlideInDown.springify().damping(18)` sehingga pill aksi memantul naik-turun sebelum diam.
  - Kini memakai satu gerak tenang: fade dengan geser 10px, durasi 160ms, dan `Easing.out(Easing.quad)`.
- **Animasi Tutup Benar-Benar Jalan**:
  - Sebelumnya komponen langsung `return null` ketika `visible` bernilai false, sehingga `SlideOutDown` tidak pernah tampil dan menu menutup mendadak.
  - Modal kini tetap terpasang selama 160ms transisi keluar, jadi durasi masuk dan keluar sama dan lapisan scrim selesai bersamaan.
- **Umpan Balik Tekan Lebih Halus**:
  - Tombol (+) di tab bar dan tombol (x) di menu aksi memakai `withTiming` 120ms saat ditekan, menggantikan skala yang berubah seketika.

---

## [1.4.1] - 26 November 2026

### Target Pagu Anggaran Tersimpan Permanen
- **Perbaikan Target Pagu Kembali ke Default**:
  - Mengatasi masalah target pagu bulanan (nominal dan periode) yang kembali ke `Rp 3.000.000` / `30H` setelah berpindah halaman. Sebelumnya nilai target hanya disimpan di `useState` lokal `BudgetTab` sehingga hilang saat komponen di-unmount ketika berpindah tab.
  - Target pagu kini dipersistenkan ke `AsyncStorage` dengan key `@amyoney_budget_settings` dan dimuat kembali setiap halaman Pagu Anggaran dibuka.
- **Penyimpanan Periode & Dompet Sumber**:
  - Metode periode (hitungan hari atau rentang kalender), tanggal mulai/selesai, serta dompet sumber dana ikut tersimpan bersama target pagu.
- **Alokasi Kategori Tetap Akurat**:
  - Perhitungan persentase alokasi kategori kini memakai target pagu tersimpan, bukan angka default, sehingga nominal alokasi tidak berubah setelah aplikasi dibuka ulang.

---

## [1.4.0] - 21 November 2026

### Optimasi Fleksibilitas Tipografi & Penyesuaian Ruang Teks Nominal
- **Penyesuaian Descender Tipografi Input Transaksi**:
  - Memperbaiki pemotongan ekor huruf `p` pada tulisan `"Rp"` di area nominal modal pencatatan transaksi (`AddTransactionModal`).
  - Menambahkan properti `lineHeight: 48` pada font 38px, `includeFontPadding: false`, dan `marginVertical: 4` agar teks memiliki ruang render vertikal yang sempurna di Android.
  - Mengaktifkan `adjustsFontSizeToFit` dengan `minimumFontScale: 0.65` dan `numberOfLines: 1` agar saat mengetikkan nominal panjang (misal puluhan juta), ukuran teks otomatis menyesuaikan tanpa menabrak batas atau terpotong.
- **Pill Filter Transaksi Horizontal Fleksibel**:
  - Mengubah baris tombol filter jenis transaksi (*Semua, Pengeluaran, Pemasukan, Transfer*) di halaman Riwayat Transaksi menjadi kontainer yang dapat digulir horizontal secara halus (`horizontal ScrollView` dengan `showsHorizontalScrollIndicator: false`).
  - Menghilangkan masalah terpotongnya tombol di tepi kanan layar ponsel (seperti tombol *"Transfer"* yang terpotong pada layar sempit).
- **Pemisahan & Fleksibilitas Baris Ringkasan Pagu**:
  - Mengatasi teks yang saling bertabrakan antara `"Dialokasikan Rp 10.550.000"` dan `"Aman Rp 333.333/hari"` di kartu Target Pagu Bulanan.
  - Menambahkan properti `gap: 12`, `flexWrap: 'wrap'`, dan `flexShrink: 1` pada kontainer ringkasan.
  - Mengaktifkan `adjustsFontSizeToFit` dengan `minimumFontScale: 0.8` sehingga teks nominal besar otomatis menyesuaikan ukuran font dan tidak pernah menempel atau menabrak satu sama lain di layar perangkat apa pun.
- **Penyesuaian Fleksibilitas Nominal Uang**:
  - Mengatasi kendala teks nominal bertumpuk atau terpotong pada huruf descender (seperti ekor huruf `p` pada `Rp` yang menabrak teks di bawahnya).
  - Menetapkan `lineHeight: 46` yang cukup untuk font ukuran 36px, `includeFontPadding: false`, dan `marginVertical: 4`.
  - Mengaktifkan `adjustsFontSizeToFit` dengan `minimumFontScale: 0.7` dan `numberOfLines: 1` agar angka nominal yang panjang (misalnya puluhan hingga ratusan juta) otomatis menyesuaikan ukuran font tanpa terpotong atau merusak tata letak.

---

## [1.3.9] - 9 November 2026

### Harmonisasi Kontras Mode Terang & Rapi Lembut Modal Input Transaksi
- **Sinkronisasi Warna Tombol (+) Tab Bar Sesuai Tema**:
  - Mengubah gradien tombol squircle (+) tengah pada navigasi bawah dan tombol tutup menu aksi cepat agar dinamis mengikuti token warna tema aktif (`colors.brandAccent` dan `colors.brandPrimary`), bukan lagi biru statis (`#60A5FA` -> `#2563EB`).
  - Saat memilih tema **Emerald Forest**, tombol (+) kini otomatis berwarna **hijau emerald/mint** yang serasi sempurna dengan header dan elemen lainnya. Begitu pula pada tema Obsidian dan Terracotta.
- **Harmonisasi Kontras Mode Terang**:
  - Mengganti gradien header biru pekat yang kontras tajam menjadi gradien langit lembut (`#E0F2FE` -> `#F8FAFC`) yang menyatu alami dengan kartu putih dan teks gelap berstandar WCAG AAA.
  - Menyelaraskan seluruh preset tema (Forest, Sapphire, Obsidian, Terracotta) agar gradien terang di latar atas terasa tenang, ethereal, dan tidak lagi memisah secara canggung dari area konten putih di bawahnya.
- **Optimasi Layout Modal Input Transaksi**:
  - Menghapus kartu asisten/analisis redundant ("Evaluasi Catatan Belanja") yang mempersempit layar modal pencatatan.
  - Menyusun alur formulir secara teratur dan lapang: Pemilih Dompet Sumber -> Segmented Tipe -> Angka Nominal Terpusat -> Pilihan Kategori Ramping -> Catatan & Tombol Kamera OCR -> Keypad Terintegrasi -> Tombol Simpan Lebar.
- **Proporsi Tipografi Nominal Input**:
  - Menyesuaikan ukuran angka nominal menjadi 38px dengan tracking proporsional (`letterSpacing: -1`) sehingga tampak seimbang dan tidak lagi menabrak elemen sekitarnya.

---

## [1.3.8] - 9 November 2026

### Redesain Kompak Multi-Kolom Web & Pintasan Mandiri Tiap Tab (Kippo Aesthetic)
- **Penyempurnaan Squircle (+) Tab Bar Bebas Artefak**:
  - Memperbaiki pembungkus tombol squircle tengah dengan radius presisi (`borderRadius: 16`), dimensi identik 48x48, dan `backgroundColor: 'transparent'`, menghilangkan artefak sudut kotak hitam di web sehingga pendar dan sudutnya benar-benar mulus.
- **Navigasi Profil Mulus (Bukan Popup Terpotong)**:
  - Mengetuk tombol profil di beranda kini langsung beralih ke tab Pengaturan utama yang lapang secara mulus tanpa memicu dialog popup terpotong.
- **Header Tanggal Bersih pada Tab "Semua" Transaksi**:
  - Tampilan transaksi pada mode tab "Semua" kini selalu memiliki pengelompokan header tanggal yang jelas (`9 Nov 2026 · 2 Transaksi`), sehingga tidak lagi tampil sebagai daftar datar tanpa tanggal.
- **Eliminasi Teks Berlebih & Desain Minimalis di Pengaturan**:
  - Menghapus paragraf penjelasan panjang, bullet points tutorial notifikasi, dan teks petunjuk yang membuat layar sesak. Layar pengaturan kini bernapas lega, bersih, dan ringkas ala iOS/Kippo.
- **Perombakan Total Kartu Pagu Anggaran**:
  - Mengeliminasi kotak ganda analitis yang padat teks. Digantikan dengan satu kartu ringkasan target pagu yang ramping.
  - Kartu kategori belanja didesain ulang menjadi kartu squircle 1-tap yang elegan dengan progress bar halus, nominal terpakai/pagu yang rapi, dan tanpa tombol ganda kecil `[Ubah]` & `[Pagu]` yang menumpuk.
- **Relayout Dashboard Web Multi-Kolom (Bukan Simulator Sempit)**:
  - Di browser web desktop, kartu dan widget tidak lagi meregang canggung atau dipaksa ke dalam kotak simulator ponsel yang sempit.
  - Tampilan otomatis tertata rapi dalam sistem grid multi-kolom terpusat (`maxWidth: 1040-1140px`) yang elegan, lapang, dan proporsional.
- **Pintasan Mandiri Per Halaman (Contextual Shortcuts Tanpa Bertumpuk)**:
  - Menghapus penumpukan seluruh tombol fitur di Beranda.
  - Beranda kini memiliki pintasan cepat catat pengeluaran, pemasukan, transfer dompet, dan pindai struk.
  - Pagu Anggaran memiliki tombol pintasan langsung `+ Kategori` di header.
- **Pengaturan Dashboard 2-Kolom Web**:
  - Halaman Pengaturan pada desktop web kini terbagi menjadi 2 kolom rapi: Profil, Sinkronisasi Cloud, dan Info Versi di kolom kiri; Tema, Palet Aksen, Mata Uang, dan Notifikasi di kolom kanan.
- **Modal Catat Transaksi Kompak & Dinamis (Kippo Add Activity)**:
  - Judul dinamis yang menyesuaikan jenis transaksi: *"Catat Pengeluaran"*, *"Catat Pemasukan"*, atau *"Transfer Dompet"*.
  - Pengalih jenis transaksi 1-tap (*Segmented Pill Group*) yang responsif.
  - Label dompet adaptif (*"masuk ke"* saat pemasukan, *"dari"* saat pengeluaran).
  - Tampilan nominal besar bersih dengan tipografi tabular dan informasi saldo terkini.
  - Tombol simpan dengan warna kontekstual (Coral Red untuk pengeluaran, Emerald Green untuk pemasukan, Brand Accent untuk transfer).
- **Menu Aksi Cepat Ringkas & Bahasa Indonesia**:
  - Speed dial melayang kini bersih dengan 4 opsi esensial berbahasa Indonesia murni (*Pindai Struk, Transfer Dompet, Pemasukan, Pengeluaran*) tanpa tombol asing non-fungsional.
- **Bottom Navigation Bar Presisi Kippo**:
  - Tombol tengah squircle bercahaya biru gradien langit cerah (`#60A5FA` -> `#2563EB`) dengan ikon (+) putih bersih dan dock tengah ramping di desktop web.

---

## [1.3.7] - 9 November 2026

### Penyelarasan 1:1 Kippo, Mode Gelap Mewah & Bahasa Indonesia
- **Penyelarasan Bahasa Indonesia & Copywriting Bersih**:
  - Mengembalikan seluruh teks (modal pencatatan aktivitas, menu aksi cepat, header beranda, tombol aksi) ke Bahasa Indonesia yang lugas dan bersahabat tanpa istilah asing yang membingungkan.
- **Perombakan Total Mode Gelap (Deep Midnight & Ambient Aurora)**:
  - Mengeliminasi warna latar muram dan garis batas kotak kaku (`borderWidth` tebal) yang sebelumnya membuat mode gelap tampak tidak rapi ("kureng").
  - Menghadirkan palet *velvety deep space* dengan *frosted glass hairline border* (`rgba(255, 255, 255, 0.08)`), permukaan kartu mengambang halus, teks putih berdefinisi tajam (`#FFFFFF`), dan gradien aurora malam yang menyatu sempurna.
- **Menu Aksi Cepat Fungsional & Shortcut Pindai Struk**:
  - Menggantikan tombol non-fungsional dengan tombol *"Pindai Struk"* langsung ke kamera OCR serta aksi transfer dompet, pemasukan, pengeluaran, dan tambah kategori.
- **Penyederhanaan Layout Beranda (Bebas Sesak)**:
  - Menghilangkan penumpukan tombol fitur yang ramai di beranda, menjaga estetika lapang Kippo dengan *Batas Aman Belanja*, *Saldo Keseluruhan*, *Kategori Anggaran*, dan *Aktivitas Terkini* terbuka.
- **Pemisahan Fitur Bersih per Halaman**:
  - Setiap halaman (Pagu, Transaksi, Tabungan & Hutang, Statistik, Pengaturan) berdiri mandiri dengan pintasan aksi yang relevan pada modulnya masing-masing tanpa tumpang tindih.
- **Perbaikan Syntax Splash Screen Web**:
  - Memperbaiki kendala syntax pada overlay splash web sehingga kompilasi dan render di web maupun mobile berjalan 100% mulus.

---

## [1.3.6] - 9 November 2026

### Redesain Antarmuka Bersih & Lapang (Kippo UI Experience)
- **Desain Visual Bersih & Ringan (Inspirasi Kippo)**:
  - Seluruh layout Beranda dan halaman utama dirombak agar tidak sesak dan terasa sangat ringan. Menghilangkan hero card kotak gelap pekat bertumpuk, digantikan dengan tipografi minimalis, kartu saldo mengambang (*Current Balance*), dan ruang bernapas yang luas.
- **Safe to Spend Highlight**:
  - Saldo batas belanja aman bulanan dan harian kini tampil bersih di bagian atas dengan tipografi besar dan micro-copy informatif (*e.g. "X hari tersisa bulan ini, aman belanja Rp Y/hari"*).
- **Budget Category Horizontal Carousel**:
  - Slider mini-card anggaran horizontal bergaya modern lengkap dengan indikator progress bar dan rasio belanja per kategori.
- **Bottom Navigation Bar Ramping & Quick Actions Speed Dial (+)**:
  - Navigasi bawah mengadopsi ikon-ikon ramping persis desain Kippo (Home squircle solid, Layer stack, Clock history, dan Nut settings).
  - Tombol (+) squircle tengah memicu menu aksi melayang (*Quick Action Menu*) dengan opsi cepat: *Catat Pengeluaran, Catat Pemasukan, Transfer Antar Dompet, dan Tambah Kategori*.
- **Harmonisasi Palet Warna & Splash Screen**:
  - Palet 4 preset warna tema (*Emerald Forest, Royal Sapphire, Midnight Obsidian, Nordic Terracotta*) diadaptasi ke nuansa pastel ringan dan lapang.
  - Splash screen pembuka kini menggunakan latar belakang terang/bersih serasi dengan tema.

---

## [1.3.5] - 4 November 2026

### Persistensi Sesi Login Mobile & Dialog Pemilihan Akun Google
- **Penyimpanan Sesi Login Permanen di Mobile (AsyncStorage Persistence Adapter)**:
  - Memperbaiki kegagalan resolusi fungsi `getReactNativePersistence` dari paket `firebase/auth` v13 pada lingkungan React Native.
  - Mengimplementasikan adapter persistensi kustom berbasis `@react-native-async-storage/async-storage` yang mengadopsi standar interface `Persistence` Firebase secara mandiri dan aman.
  - Token autentikasi dan status user login kini tersimpan permanen di penyimpanan lokal HP sehingga pengguna tidak ter-logout secara tiba-tiba saat aplikasi ditutup atau dimatikan oleh sistem.
- **Dialog Pemilihan Akun Google (Select Account)**:
  - Mengonfigurasi parameter `selectAccount: true` dan `extraParams: { prompt: 'select_account' }` pada `Google.useIdTokenAuthRequest`.
  - Sistem kini menyajikan dialog *Choose an Account* (pemilih akun Google yang tersimpan di HP) alih-alih menampilkan formulir pengisian email & kata sandi secara manual.
- **Dukungan Popup Login Google di Web**:
  - Memperbaiki `Firebase: Error (auth/argument-error)` saat `signInWithPopup` di web lokal dengan menggunakan konfigurasi bawaan `getAuth(app)` yang otomatis menyertakan `browserPopupRedirectResolver`.

---

## [1.3.4] - 2 November 2026

### Umpan Balik Getaran Native (Haptic & Vibration) & Pengujian Respon
- **Integrasi Vibration Native Android/iOS Universal**:
  - Mengimplementasikan `haptic-service` menggunakan API `Vibration` bawaan React Native yang kompatibel dan terasa bergetar di seluruh tipe perangkat smartphone Android (tanpa memerlukan haptic motor mahal).
  - Setiap kali menekan angka pada keypad bawaan modal transaksi, smartphone akan bergetar singkat (15ms tactile click feedback).
- **Pola Getar Sukses Simpan Transaksi**:
  - Saat menekan tombol simpan transaksi (✓) atau tombol konfirmasi, smartphone akan bergetar pola ganda (success pattern: 25ms-40ms-35ms) disinkronkan bersama nada audio kristal *chime*.
- **Tombol Uji Coba Getaran di Menu Pengaturan**:
  - Menyediakan dua tombol interaktif di tab Pengaturan (*Tes Ketukan Keypad* dan *Tes Simpan Transaksi*) agar pengguna dapat menguji dan merasakan respon getaran secara langsung.

---

## [1.3.3] - 2 November 2026

### Persistensi Tema & Sinkronisasi Warna Splash Screen Native
- **Penyimpanan Tema Permanen di HP (AsyncStorage Native)**:
  - Memperbaiki akar masalah di mana pemilihan tema warna (*Emerald Forest, Royal Sapphire, Midnight Obsidian, Nordic Terracotta*), mode gelap/terang, dan mata uang sebelumnya hanya disimpan via `window.localStorage` (yang tidak bekerja di lingkungan React Native mobile).
  - Mengintegrasikan `@react-native-async-storage/async-storage` sebagai media persistensi utama di Android dan iOS sehingga tema tidak pernah ter-reset kembali ke default saat aplikasi di-close atau di-kill.
- **Sinkronisasi Splash Screen Mengikuti Warna Tema**:
  - `AnimatedSplashOverlay` dan `RootContent` kini menunggu status `isThemeLoaded` sebelum menyembunyikan splash screen, memastikan warna latar, teks branding, dan ikon logo splash screen langsung memakai palet tema aktif Anda seketika saat aplikasi dibuka.
- **Persistensi Pilihan Mata Uang**:
  - Pilihan mata uang (IDR, USD, EUR, SGD, JPY) kini juga disimpan secara persisten di penyimpanan native perangkat.

---

## [1.3.2] - 2 November 2026

### Desain Input Transaksi Terintegrasi & Penyempurnaan Riwayat Transaksi
- **Desain Input Transaksi Baru Ergonomis**:
  - Mengadopsi inspirasi visual satu tangan (*one-handed mobile friendly*) dengan susunan yang bersih: tombol *Batalkan* di kiri atas, tab segmented tipe transaksi (*Pengeluaran, Pemasukan, Transfer*), dan grid ikon kategori 4-kolom yang nyaman disentuh.
  - Slot kategori terakhir dilengkapi tombol *+ Pengaturan* untuk mengelola atau menambah kategori kustom dengan cepat.
- **Keypad Angka Terintegrasi (Built-in Numeric Keypad)**:
  - Menyertakan custom keypad angka yang konsisten di semua layar tanpa gangguan keyboard bawaan sistem HP yang sering menutupi konten.
  - Dilengkapi tombol cepat nominal `000`, tombol hapus `⌫`, tombol shortcut kalender `Hari ini`, serta tombol simpan centang `✓`.
- **Perbaikan Riwayat Transaksi (Nama Kategori & Ikon Asli)**:
  - Memperbaiki bug di mana nama kategori sebelumnya tidak tampil dan tertutup oleh catatan. Kini nama kategori selalu menjadi judul utama.
  - Mengganti inisial teks dua huruf dengan ikon grafis kategori (`Ionicons`) berwarna aksen asli.
  - Catatan transaksi kini tersusun rapi di baris kedua dan tidak lagi terpotong kaku.
- **Modal Detail Transaksi Utuh**:
  - Mengetuk item transaksi di riwayat kini membuka kartu detail lengkap untuk membaca catatan panjang, informasi dompet sumber & tujuan, serta aksi hapus transaksi secara aman.

---

## [1.3.1] - 31 Oktober 2026

### Desain Minimalis Modern Pagu Anggaran & Bottom Sheet Sticky Footer
- **Bottom Sheet Input Transaksi Sticky Footer (Pemasukan/Pengeluaran/Transfer)**:
  - Tombol **"Simpan Transaksi"** dan **"Batal"** pada modal input pemasukan, pengeluaran, dan transfer kini dibuat **terkunci permanen di bawah (Sticky Action Footer)**. Pengguna dapat langsung menekan tombol simpan seketika tanpa perlu men-scroll layar, dengan safe area bottom insets yang nyaman.
  - Bagian form (pilihan dompet, scanner struk, input nominal, grid kategori, catatan) berada di dalam area scroll tersendiri yang mulus (*smooth scrolling*).
- **Bottom Sheet Atur Pagu Sticky Footer**:
  - Tombol **"Terapkan Target"** dan **"Batal"** pada modal pengaturan pagu keseluruhan maupun pagu kategori kini juga dibuat sticky di dasar modal.
- **Pembersihan Kartu Hero Pagu Anggaran**:
  - Mengeliminasi tumpukan chip dompet yang berdesakan di kartu target utama menjadi satu badge status ringkas: *Sumber Dana: [Nama Dompet / Semua Dompet] (Tersedia Rp ...)*.
  - Memperbarui hierarki tipografi dengan angka target yang proporsional, serta progress bar yang ramping dan elegan.
- **Banner Evaluasi Finansial Minimalis (Anti-Slop)**:
  - Mengganti kotak insight yang sebelumnya tebal dan mencolok dengan status bar horizontal yang ringkas, bersih, dan menggunakan micro-badge ikon yang proporsional.
- **Penyempurnaan Kartu Kategori Belanja**:
  - Memberikan *whitespace* yang lega pada tiap kartu kategori, membatasi teks nama kategori dengan `numberOfLines={1}` agar tidak bertabrakan dengan tombol aksi, dan menyederhanakan ukuran tombol aksi.

---

## [1.3.0] - 30 Oktober 2026

### Arsitektur State Reaktif Real-Time & Konversi Kurs Valuta Dinamis
- **Arsitektur State Reaktif Global Tanpa Sync Manual**:
  - Rombak total alur data menggunakan `MoneyContext` dan `MoneyProvider` terpusat di `_layout.tsx`.
  - Semua layar dan komponen (`OverviewTab`, `TransactionsTab`, `BudgetTab`, modal input) kini terhubung ke Single Source of Truth yang sama.
  - Setiap penambahan transaksi, penghapusan transaksi, penambahan/penghapusan dompet, hingga perubahan kategori **langsung tampil di layar seketika (0 ms)** tanpa perlu sinkronisasi manual atau buka-tutup tab.
- **Optimistic State Updates**:
  - Manipulasi data mutasi secara instan mengupdate memory state aplikasi sebelum dan bersamaan dengan operasi asinkron ke SQLite lokal dan Cloud Firestore.
- **Konversi Nilai Tukar Kurs Valuta Dinamis**:
  - Mengubah mata uang di pengaturan (USD, EUR, SGD, JPY, IDR) kini **menghitung nilai tukar riil secara dinamis dan proporsional**, bukan sekadar mengganti simbol mata uang.
  - Nilai Rp 162.000 otomatis terkonversi secara matematis menjadi sekitar ~$10.00 di USD, €9.17 di EUR, S$13.22 di SGD, dan ¥1.540 di JPY sesuai kurs pasar aktual.
- **Layanan Kurs & Offline Resilient**:
  - Mengimplementasikan `ExchangeRateService` yang mengambil kurs terkini secara otomatis dari API valuta dengan cache lokal 1 jam dan fallback terkalibrasi saat perangkat sedang offline.

---

## [1.2.9] - 29 Oktober 2026

### Alur Pagu Berbasis Saldo Dompet, Date Picker Kalender & Sinkronisasi Paralel
- **Alur Pagu Berbasis Saldo Dompet Nyata**:
  - Menentukan anggaran kini diawali dengan memilih sumber dana (Dompet/Rekening tertentu atau Semua Dompet).
  - Nominal pagu otomatis divalidasi dan **tidak dapat melebihi saldo awal yang tersedia di dompet yang dipilih**.
  - Dilengkapi tombol cepat proporsional (25%, 50%, 75%, dan 100% dari saldo dompet terpilih).
- **Alokasi Pagu ke Kategori Belanja**:
  - Setelah pagu utama ditentukan dari saldo dompet, pengguna membagi/mengalokasikan anggaran ke pos-pos kategori belanja (secara nominal Rp atau persentase %).
  - Terdapat indikator real-time persentase penggunaan dan sisa alokasi.
- **Date Picker & Multi Rentang Pagu Anggaran**:
  - Modal Atur Pagu kini menyediakan pilihan metode periode: **Hitungan Hari** atau **Pilih Rentang Tanggal** (Tanggal Mulai s/d Tanggal Selesai) lengkap dengan shortcut: *Bulan Ini*, *Siklus Gajian (25 - 25)*, dan *30 Hari Ke Depan*.
- **Perbaikan Simpan Transaksi Instan**:
  - Transaksi pemasukan, pengeluaran, dan transfer kini tersimpan secara paralel ke SQLite lokal dan Cloud Firestore, saldo langsung berubah seketika tanpa delay.
- **Sinkronisasi Otomatis Nol-kan Saldo**:
  - Aksi "Nol-kan Saldo" kini otomatis tersinkronisasi seketika ke database SQLite lokal dan Cloud Firestore secara paralel, sehingga status saldo selalu konsisten di perangkat manapun.
- **Notifikasi Persisten & Evaluasi Pagu Pintar**:
  - Preferensi toggle notifikasi kini tersimpan secara persisten menggunakan AsyncStorage sehingga tidak mati/berubah saat aplikasi ditutup dan dibuka kembali.
  - Cakupan notifikasi diperluas: pengingat malam pukul 20:00 WIB, notifikasi peringatan pagu kritis (≥80%), dan rekomendasi batas belanja aman harian.
- **Kelola Akun & Dompet Mandiri**:
  - Menambahkan akun bank/dompet digital baru dengan pilihan tipe (Bank, Tunai, E-Wallet, Lainnya), warna tema, dan saldo awal.
  - Mengubah saldo, nama, dan warna dompet yang ada kapan saja.
  - Menghapus akun/dompet dengan dialog konfirmasi aman.
  - Memilih dompet mana saja yang aktif dan ditampilkan pada beranda ringkasan saldo.
- **Tambah & Hapus Kategori Pagu Anggaran**:
  - Tombol "+ Kategori" langsung pada daftar Pagu Anggaran untuk menambahkan kategori pengeluaran baru dengan warna dan ikon kustom.
  - Tombol "Hapus Kategori Ini" pada modal ubah kategori untuk menghapus kategori belanja yang tidak diinginkan.
- **Alur Pagu Anggaran Fleksibel**:
  - Menentukan total pagu target keseluruhan terlebih dahulu (nominal & periode jangka waktu hari/minggu/bulan).
  - Alokasi ke masing-masing kategori pengeluaran bisa diatur secara persentase (%) terhadap target keseluruhan atau nominal langsung (Rp).
  - Dilengkapi progress bar visual alokasi real-time dan perhitungan batas aman belanja harian.
- **Penyatuan Daftar Kategori Pagu (No Redundancy)**:
  - Menggabungkan "Pagu Kategori Aktif" dan "Semua Kategori Belanja" menjadi satu daftar terpadu yang elegan dan informatif.
- **Fitur Ubah Kategori Mandiri**:
  - Setiap kategori kini memiliki tombol "Ubah" untuk mengedit nama kategori, warna aksen, dan ikonnya kapan saja.
- **Bottom Sheet Interaktif & Mudah Ditutup**:
  - Semua bottom sheet (Catat Transaksi, Pemilih Kategori, Atur Pagu, Kelola Dompet) kini bisa ditutup dengan mengetuk area luar / latar belakang modal atau tombol batal/tutup.
- **Pembersihan Navbar Beranda**:
  - Header atas beranda kini hanya memuat shortcut **Statistik** dan **Pengaturan**.
  - Tombol **Sync** dan **Profil Akun** ditempatkan rapi di dalam halaman Pengaturan.
- **Perbaikan Garis Kurs & Safe Area**:
  - Teks kurs "Rp" sejajar horizontal dengan angka tanpa tenggelam.
  - Seluruh modal memiliki padding bawah dinamis agar tombol aksi tidak tabrakan dengan bilah navigasi 3-tombol HP Android.

---

## [1.2.8] - 29 Oktober 2026

### Sesi Login Permanen & Bottom Bar Safe Area Adaptif
- **Sesi Login Permanen (Firebase Persistence)**:
  - Mengintegrasikan `getReactNativePersistence(ReactNativeAsyncStorage)` pada [firebase.ts](file:///d:/laragon/www/Amyoney/src/services/firebase.ts) sehingga akun Google tetap login saat aplikasi ditutup dan dibuka kembali.
- **Perbaikan Tab Bar Safe Area & Navigasi**:
  - Menggunakan `useSafeAreaInsets` pada [custom-tab-bar.tsx](file:///d:/laragon/www/Amyoney/src/components/navigation/custom-tab-bar.tsx) agar bilah menu tidak menabrak bilah navigasi 3-tombol sistem HP.
  - Menukar posisi tab: **Pagu Anggaran** kini menjadi menu utama bilah bawah, sedangkan **Statistik** dapat diakses lewat shortcut header atas beranda.
- **Deteksi Patch Notes Otomatis**:
  - Memastikan modal catatan pembaruan selalu otomatis muncul menyambut pengguna setiap kali rilis versi baru diterapkan.

---

## [1.2.7] - 28 Oktober 2026
 
### Perbaikan Bottom Bar Safe Area, Pagu Anggaran, & Intent Filter Google Native
- **Safe Area Insets pada Custom Bottom Bar**:
  - Mengintegrasikan `useSafeAreaInsets` pada [custom-tab-bar.tsx](file:///d:/laragon/www/Amyoney/src/components/navigation/custom-tab-bar.tsx) agar bilah navigasi bawah otomatis memiliki padding aman dan tidak menabrak bilah navigasi 3-tombol atau bar gesture bawaan sistem Android.
- **Pembaruan Susunan Menu Bottom Bar**:
  - Memasukkan tab **Pagu Anggaran** ke bilah bawah utama menggantikan Statistik.
  - Memindahkan shortcut akses cepat **Statistik & Analisis** ke deretan tombol header atas beranda ([overview-tab.tsx](file:///d:/laragon/www/Amyoney/src/components/tabs/overview-tab.tsx)).
- **Intent Filter Native Android**:
  - Menambahkan rute penerima deep-link `oauth2redirect.tsx` dan intent filter Google.
  - Memperbarui versi ke **1.2.7** dan Android `versionCode: 4`.

---

## [1.2.6] - 27 Oktober 2026
 
### Dukungan Penuh Google Sign-In Native di HP Android
- **Integrasi expo-auth-session Google Provider**:
  - Mengintegrasikan modul `expo-auth-session/providers/google` dan `expo-crypto`.
  - Mengonversi Google ID Token hasil otorisasi native ke Firebase Credential (`GoogleAuthProvider.credential(idToken)`).
  - Mengaktifkan tombol *Lanjutkan dengan Google* di layar autentikasi ([auth.tsx](file:///d:/laragon/www/Amyoney/src/app/auth.tsx)) untuk platform Mobile dan Web secara mulus.
  - Memperbarui versi ke **1.2.6** dan Android `versionCode: 3`.

---

## [1.2.5] - 27 Oktober 2026
 
### Deteksi Otomatis Pembaruan Aplikasi (Auto-Show Patch Notes)
- **Modal Pembaruan Otomatis**:
  - Mengintegrasikan mekanisme pendeteksi versi baru di [index.tsx](file:///d:/laragon/www/Amyoney/src/app/index.tsx).
  - Setiap kali aplikasi diperbarui (misal via OTA Update atau build baru) dan versi terbaru di `APP_PATCH_NOTES` belum pernah dilihat oleh pengguna, modal **Catatan Pembaruan** akan otomatis muncul saat pengguna login atau membuka aplikasi.
  - Menggunakan `@react-native-async-storage/async-storage` dengan kunci `@amyoney_last_seen_patch_version` sehingga pengguna hanya disuguhkan modal sekali per versi baru.
  - Memperbaiki ikon splash screen native Android pada [app.json](file:///d:/laragon/www/Amyoney/app.json) menggunakan `icon.png` bertema tanpa background putih.
  - Memperbaiki handler Google Sign In di [auth-service.ts](file:///d:/laragon/www/Amyoney/src/services/auth-service.ts) dan [auth.tsx](file:///d:/laragon/www/Amyoney/src/app/auth.tsx) untuk mencegah error runtime `undefined is not a function` pada platform mobile native (karena `signInWithPopup` milik Firebase Web SDK membutuhkan environment browser DOM).

---

## [1.2.4] - 27 Oktober 2026
 
### Dukungan EAS Update (OTA - Over-The-Air)
- **Integrasi Penuh expo-updates**:
  - Mengintegrasikan modul `expo-updates` dengan endpoint EAS Update cloud project `9add902a-4521-4ec4-b4fa-68ad37d58677`.
  - Mengonfigurasi `runtimeVersion` berbasis `appVersion` pada [app.json](file:///d:/laragon/www/Amyoney/app.json).
  - Mengonfigurasi saluran kanal (`channel: preview`, `channel: production`, `channel: development`) pada [eas.json](file:///d:/laragon/www/Amyoney/eas.json).
  - Memungkinkan pengembang mengirimkan perbaikan bug, pembaruan warna, tata letak, dan fitur JavaScript secara instan ke HP pengguna tanpa perlu membuat atau mengunduh file APK baru.
  - Memperbaiki endpoint sinkronisasi lokal ke Cloud Firestore ([sync.ts](file:///d:/laragon/www/Amyoney/src/services/sync.ts)) agar tepat mengarah ke sub-koleksi `users/{userId}/...`.
  - Memperbaiki keterbacaan teks label dan angka mutasi pada Hero Balance Card di mode terang agar selalu berkontras tinggi dan jelas terbaca.

---

## [1.2.3] - 27 Oktober 2026

### Penanganan Kesalahan Firestore & Keamanan Data
- **Graceful Error Handling Listener**:
  - Menambahkan callback penanganan error pada fungsi `onSnapshot` (`subscribeWallets`, `subscribeCategories`, dan `subscribeTransactions`) di [firestore-service.ts](file:///d:/laragon/www/Amyoney/src/services/firestore-service.ts).
  - Menghilangkan crash layar `Uncaught Error in snapshot listener: FirebaseError: [code=permission-denied]` ketika Security Rules Firestore belum diizinkan.

---

## [1.2.2] - 27 Oktober 2026

### Rekap Mutasi Harian & Bulanan Lengkap
- **Tab Transaksi dengan Pilihan Mode Pengelompokan**:
  - Menambahkan switcher tampilan: **Rekap Harian**, **Rekap Bulanan**, dan **Semua**.
  - **Rekap Harian**: Menampilkan tanggal, jumlah transaksi di hari tersebut, total pengeluaran harian, total pemasukan harian, serta rincian tiap mutasi.
  - **Rekap Bulanan**: Menampilkan bulan berjalan, akumulasi pengeluaran dan pemasukan bulanan, total kuantitas transaksi, serta daftar mutasi bulan tersebut.
  - Semua nominal di rekap otomatis mengikuti mata uang aktif (IDR, USD, EUR, SGD, JPY).

### Penyelarasan Warna Badge & Font Tema
- **Sinkronisasi Otomatis**:
  - Badge inisial dan teks mutasi kini mengadopsi token warna tema aktif (`colors.brandPrimary`, `colors.backgroundSelected`, `colors.income`, dan `colors.incomeBg`) sehingga selalu sinkron dengan preset warna yang dipilih di menu Pengaturan.

---

## [1.2.1] - 27 Oktober 2026
- Multi-Mata Uang & Kurs Global secara reaktif.
- Perbaikan Favicon Web Metro dengan Base64 Data URI.
- Penambahan Aturan Patch Note Otomatis di [.agents/PATCH_NOTE_RULE.md](file:///d:/laragon/www/Amyoney/.agents/PATCH_NOTE_RULE.md).

## [1.2.0] - 27 Oktober 2026
- Smart Receipt Scanner (OCR).
- Preset 4 Palet Warna Fintech & Dark/Light mode.

## [1.1.0] - 27 Oktober 2026
- Sinkronisasi Cloud Firestore realtime.
- Floating bottom bar 5 navigasi.
