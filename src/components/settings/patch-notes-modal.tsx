import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAppTheme } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

export interface PatchNoteItem {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const APP_PATCH_NOTES: PatchNoteItem[] = [
  {
    version: '1.6.11',
    date: '25 Desember 2026',
    title: 'Splash Screen Pertama Ikut Tema',
    highlights: [
      'Splash Sistem Sesuai Tema: Splash pertama dari Android kini memakai warna dan logo preset terakhir (Emerald Forest, Royal Sapphire, Midnight Obsidian, Nordic Terracotta), sama seperti splash kedua.',
      'Hanya untuk Build Baru: Aturan splash ada di konfigurasi native Android, jadi perubahan ini baru berlaku setelah memasang APK hasil EAS Build baru, bukan lewat OTA.'
    ],
  },
  {
    version: '1.6.10',
    date: '25 Desember 2026',
    title: 'Deteksi Pembaruan Lebih Cepat',
    highlights: [
      'Cek Langsung Saat Dibuka: Jeda 2,5 detik dihapus dan pemeriksaan EAS Update kini dimulai sejak aplikasi pertama dimuat, tanpa menunggu splash, login, atau data.',
      'Pemberitahuan Lebih Awal: Kartu pembaruan langsung muncul saat versi baru diketahui dan menampilkan progres unduhan, lalu berubah menjadi tombol "Pasang Sekarang" setelah unduhan selesai.',
      'Coba Lagi Otomatis: Bila internet belum tersedia, aplikasi mencoba ulang beberapa kali dengan jeda singkat dan tetap memeriksa saat kembali ke foreground.'
    ],
  },
  {
    version: '1.6.9',
    date: '25 Desember 2026',
    title: 'Data Dummy Lama Ikut Dibersihkan',
    highlights: [
      'Transaksi Dummy Hilang Otomatis: Transaksi contoh "Makan Siang" dan "Ongkos Transport" yang masih tersimpan di versi web kini dihapus saat aplikasi dibuka.',
      'Saldo Palsu Ikut Dibersihkan: Saldo awal palsu dompet contoh, target tabungan contoh, dan hutang contoh ikut dihapus tanpa menyentuh transaksi asli Anda.',
      'Data Cloud Ikut Bersih: Saat login, data contoh dengan ID dan isi yang sama juga dihapus dari akun cloud.',
    ],
  },
  {
    version: '1.6.8',
    date: '25 Desember 2026',
    title: 'Ikon Kalender & Header Pagu Responsif',
    highlights: [
      'Ikon Konsisten: Tanggal periode pada kartu pagu anggaran kini memakai ikon kalender garis, bukan emoji, jadi tampil seragam di semua perangkat.',
      'Tombol Tidak Terpotong: Judul dan tombol "Atur Alokasi" di header kategori kini menyesuaikan lebar layar ponsel, jadi tombol tetap utuh dan teks judul yang membungkus.',
    ],
  },
  {
    version: '1.6.7',
    date: '24 Desember 2026',
    title: 'Pembersihan Data Contoh & Isolasi Akun',
    highlights: [
      'Tanpa Data Demo: Versi web tidak lagi membuat saldo contoh, transaksi palsu, target tabungan contoh, atau catatan hutang contoh. Pengguna baru mulai dari data kosong yang jujur.',
      'Tanpa Anggaran Otomatis: Halaman Pagu Anggaran tidak lagi membuat anggaran 3 juta secara diam-diam, dan kolom total tidak lagi terisi 3 juta saat membuat anggaran baru.',
      'Struk Tanpa Karangan: Pindai struk tidak lagi menampilkan struk contoh Rp 92.000. Selama pembaca teks belum tersedia, aplikasi meminta Anda mengisi nominal secara manual.',
      'Rekening Dibuat Sendiri: Tidak ada lagi dompet contoh yang dibuat otomatis. Bila belum punya rekening, Beranda menampilkan saldo Rp 0 dan tombol untuk menambah rekening.',
      'Data Per Akun: Penyimpanan lokal dipisah per pengguna, target tabungan dan buku hutang ikut tersimpan ke cloud akun, dan data tamu tidak lagi disalin otomatis ke akun lain.',
      'Kurs Jujur: Konversi mata uang hanya memakai kurs live atau cache terakhir; bila kurs belum tersedia, nominal ditampilkan dalam Rupiah tanpa kurs karangan.',
      'Data Lama Aman: Transaksi, saldo, rekening, tabungan, dan anggaran asli yang sudah tersimpan tidak dihapus otomatis.',
    ],
  },
  {
    version: '1.6.6',
    date: '24 Desember 2026',
    title: 'Splash Screen Sistem Mengikuti Tema',
    highlights: [
      'Pembukaan Lebih Konsisten: Layar pembuka sistem Android kini memakai warna latar dan logo sesuai tema yang terakhir dipilih, bukan lagi Emerald Forest.',
      'Ikut Ikon Aktif: Setiap ikon tema punya tema splash sendiri, jadi saat ikon berganti, layar pembuka berikutnya ikut berganti warna.',
      'Butuh Build Baru: Aturan tema splash ada di konfigurasi native Android, jadi baru berlaku setelah memasang APK hasil build baru, bukan lewat pembaruan OTA.',
    ],
  },
  {
    version: '1.6.5',
    date: '24 Desember 2026',
    title: 'Ikon Aplikasi Mengikuti Warna Tema',
    highlights: [
      'Ikon Sesuai Warna Aksen: Ikon aplikasi di layar utama kini memakai warna Emerald Forest, Royal Sapphire, Midnight Obsidian, atau Nordic Terracotta sesuai warna aksen yang Anda pilih.',
      'Lambang Resmi per Tema: Ikon dibuat dari lambang Amyoney dengan latar gelap dan titik aksen warna tema, jadi tetap jelas di mode terang maupun gelap.',
      'Ganti Otomatis: Setelah warna aksen diganti, ikon baru terpasang saat Anda keluar dari aplikasi lalu lihat layar utama. Ini hanya berjalan di aplikasi hasil build baru, bukan Expo Go atau pembaruan OTA.',
      'Ikon Bertema Android 13+: Layer monokrom kini memakai lambang Amyoney, jadi ikon ikut warna wallpaper saat tema ikon bertema aktif.',
    ],
  },
  {
    version: '1.6.4',
    date: '24 Desember 2026',
    title: 'Audit Bug & Perbaikan Stabilitas',
    highlights: [
      'Data Web Tidak Hilang: Data di versi web kini tersimpan di penyimpanan browser, jadi tidak hilang saat halaman dimuat ulang. Data awal juga tidak lagi menimpa data pengguna.',
      'Tanggal Tidak Bergeser: Tanggal transaksi, filter bulan, laporan, dan default tanggal hari ini memakai tanggal lokal perangkat, bukan UTC.',
      'Laporan Lebih Akurat: Statistik pengeluaran per kategori kini hanya menghitung bulan berjalan, dan perhitungan pagu anggaran disamakan dengan logika utama (hanya kategori yang dialokasikan).',
      'Saldo Cloud Aman: Saldo dompet di Firestore memakai penambahan/pengurangan relatif, jadi transaksi beruntun tidak saling menimpa saldo.',
      'Sesi Tamu Tersimpan di Mobile: Mode tamu kini disimpan lewat penyimpanan aplikasi, jadi tetap masuk sebagai tamu setelah aplikasi dibuka ulang. Status dompet aktif di SQLite juga ikut tersimpan.',
    ],
  },
  {
    version: '1.6.3',
    date: '24 Desember 2026',
    title: 'Pembaruan Latar Belakang Tanpa Gangguan',
    highlights: [
      'Unduhan di Latar Belakang: Aplikasi memeriksa pembaruan EAS Update saat dibuka dan mengunduhnya diam-diam tanpa menahan atau mengganggu penggunaan.',
      'Pemberitahuan Siap Pasang: Setelah unduhan selesai, muncul kartu kecil sesuai tema aktif dengan pilihan Pasang Sekarang atau Nanti, dan hanya tampil sekali per sesi.',
      'Aman Saat Sibuk: Aplikasi tidak memuat ulang saat formulir atau transaksi sedang diproses. Pilihan Nanti membuat versi baru terpasang otomatis saat aplikasi dibuka berikutnya.',
      'Tahan Gangguan Jaringan: Kegagalan cek atau unduh karena sinyal tidak stabil diabaikan, jadi aplikasi tetap berjalan normal.',
    ],
  },
  {
    version: '1.6.2',
    date: '24 Desember 2026',
    title: 'Sinkronisasi Tema, Logo & Splash Screen Mobile',
    highlights: [
      'Splash Mobile Ikut Tema Tersimpan: Splash native kini dilepas segera setelah tema tersimpan selesai dimuat dan splash bertema siap, jadi warna preset pilihan Anda langsung terlihat tanpa menunggu proses login.',
      'Transisi Tanpa Kedip: Warna latar splash native kini punya versi terang dan gelap, dan warna latar jendela aplikasi ikut tema aktif di setiap perubahan.',
      'Komponen Mobile Selaras: Tema navigasi, status bar, latar halaman, dan bilah tab bawah kini memakai warna preset yang sama, jadi tidak ada bagian yang tertinggal di warna bawaan.',
      'Persistensi Tetap Aman: Tema, warna aksen, dan mata uang tetap dibaca dari penyimpanan perangkat sebelum antarmuka utama tampil.',
    ],
  },
  {
    version: '1.6.1',
    date: '24 Desember 2026',
    title: 'Logo & Splash Screen Dinamis Mengikuti Tema',
    highlights: [
      'Logo Preset Resmi: Logo aplikasi di splash screen dan layar masuk kini memakai aset PNG resmi per tema (Emerald Forest, Royal Sapphire, Midnight Obsidian, Nordic Terracotta) sehingga tampil tajam dan lolos bundling Android/iOS.',
      'Layar Masuk Konsisten: Layar masuk (auth) menggunakan lambang preset yang sama dengan splash screen sesuai tema aktif.',
      'Transisi Tanpa Kedip: Tema tersimpan dibaca sebelum React render, sehingga tidak ada kedipan warna bawaan saat aplikasi dibuka.',
      'Persistensi Tema: Preferensi tema tetap tersimpan di AsyncStorage dan diterapkan secara otomatis saat aplikasi dibuka kembali.',
    ],
  },
  {
    version: '1.6.0',
    date: '27 November 2026',
    title: 'Pagu Anggaran Fleksibel Independen, Riwayat & Laporan Selisih',
    highlights: [
      'Penyimpanan Permanen & Mandiri: Seluruh data pagu kini tersimpan aman ke database lokal SQLite dan Cloud Firestore. Pengaturan pagu tidak lagi hilang saat berpindah halaman dan setiap periode memiliki data anggaran independen.',
      'Periode Fleksibel & Nama Anggaran: Pengguna bebas menentukan periode berlakunya anggaran (Bulanan, Rentang Mingguan, atau Rentang Tanggal Kustom) dan memberi nama anggaran (mis. "Anggaran Operasional November", "Anggaran Liburan").',
      'Urutan Prioritas Kategori: Kategori dengan alokasi pagu selalu dimunculkan di paling atas berdasarkan nominal terbesar. Kategori tanpa pagu tidak memenuhi daftar utama.',
      'Riwayat Pagu Lengkap: Memantau daftar anggaran yang pernah dibuat dengan indikator status (Aktif, Selesai, Belum Mulai), progress pengeluaran aktual, dan modal rincian detail.',
      'Laporan Selisih Anggaran Otomatis: Perhitungan selisih real-time antara pagu dan pengeluaran aktual dengan indikator visual Aman (Hijau), Siaga (Kuning), dan Minus/Overbudget (Merah) beserta selisih per kategori.',
    ],
  },
  {
    version: '1.5.2',
    date: '26 November 2026',
    title: 'Splash Tanpa Warna Tema yang Salah',
    highlights: [
      'Splash Pembuka Netral: Splash bawaan sistem kini memakai satu warna brand (hijau lambang aplikasi) di semua mode, jadi tidak ada lagi kasus splash gelap muncul padahal aplikasi sedang bertema terang (atau sebaliknya).',
      'Tanpa Kedipan di Web: Halaman web langsung diwarnai sesuai tema dan warna aksen tersimpan sebelum JavaScript berjalan, lalu splash bertema mengambil alih tanpa pernah menampilkan warna bawaan.',
      'Logo Ikut Tema: Splash dan layar masuk kini memakai lambang yang sama untuk preset yang Anda pilih, tidak lagi selalu lambang hijau.',
      'Catatan: Warna splash sistem ditentukan saat aplikasi dibangun dan tidak bisa diubah lewat pembaruan OTA. Perubahan ini berlaku pada build berikutnya; splash bertema tetap tampil tepat setelahnya.',
    ],
  },
  {
    version: '1.5.1',
    date: '26 November 2026',
    title: 'Pilihan Warna Aksen Sejajar di Pengaturan',
    highlights: [
      'Dua Kolom Rata: Kartu Emerald Forest, Royal Sapphire, Midnight Obsidian, dan Nordic Terracotta kini berbagi lebar sama besar dua baris dua kolom, jadi tidak ada lagi kartu yang menggantung lebih pendek.',
      'Nama Warna Tidak Turun Baris: Label dibatasi satu baris; di layar sangat sempit ukuran hurufnya mengecil sedikit agar nama tetap utuh.',
      'Layar Lebar Tetap Seperti Biasa: Mulai lebar 480px, kartu kembali selebar isinya.',
    ],
  },
  {
    version: '1.5.0',
    date: '26 November 2026',
    title: 'Aksi Cepat Beranda Rapi di Layar Ponsel',
    highlights: [
      'Dua Kolom Sejajar: Tombol Pengeluaran, Pemasukan, Transfer, dan Pindai Struk kini berbagi lebar sama besar dalam susunan dua baris dua kolom, jadi tepi kanan tidak lagi bergerigi.',
      'Label Tetap Terbaca: Setiap label dibatasi satu baris dengan ikon dan teks di tengah tombol, sehingga tidak ada teks yang turun baris saat layar sempit.',
      'Layar Lebar Tetap Satu Baris: Mulai lebar 560px, keempat tombol kembali menyusun diri dalam satu baris mengikuti lebar isinya.',
    ],
  },
  {
    version: '1.4.9',
    date: '26 November 2026',
    title: 'Splash Screen Mengikuti Tema Terang & Gelap',
    highlights: [
      'Splash Native Ikut Mode Sistem: Warna latar splash pembuka kini punya versi terang dan gelap, jadi tidak lagi selalu hijau tua saat ponsel memakai mode terang.',
      'Logo Lebih Menyatu: Ukuran logo splash disamakan dengan logo di layar pembuka aplikasi, sehingga tidak ada lompatan ukuran saat splash native berganti ke splash bertema.',
      'Transisi Tanpa Kedip: Splash native baru dilepas setelah layar bertema (warna, logo, dan judul sesuai preset Anda) selesai tergambar, dan warna jendela aplikasi ikut disetel sebelum pergantian.',
      'Catatan: Warna splash native hanya bisa mengikuti mode terang/gelap sistem pada build baru. Warna preset pilihan Anda (Forest, Sapphire, Obsidian, Terracotta) tetap dipakai penuh oleh splash aplikasi setelahnya.',
    ],
  },
  {
    version: '1.4.8',
    date: '26 November 2026',
    title: 'Formulir Pagu Tidak Tertutup Keyboard',
    highlights: [
      'Bottom Sheet Ikut Naik: Saat Anda mengetik nominal di Atur Pagu Kategori atau Atur Target Pagu, formulir bergeser ke atas keyboard, jadi kolom isian dan tombol Simpan tetap terlihat.',
      'Isi Formulir Tetap Bisa Digulir: Bagian tengah sheet menyesuaikan sisa ruang di layar, sehingga tidak ada kolom yang terpotong saat keyboard terbuka.',
    ],
  },
  {
    version: '1.4.7',
    date: '26 November 2026',
    title: 'Pagu Anggaran Mulai dari Kosong',
    highlights: [
      'Tanpa Nominal Bawaan: Target pagu tidak lagi terisi 3 juta saat halaman dibuka. Nilainya mulai dari Rp 0 sampai Anda mengaturnya sendiri.',
      'Formulir Benar-Benar Kosong: Kolom nominal, persentase, periode, dan tanggal pada Atur Target Pagu serta Atur Pagu Kategori terbuka tanpa isi, jadi tidak ada angka atau tanggal yang terpakai tanpa Anda sadari.',
      'Tanpa Pagu dari Seeder: Kategori awal tidak lagi membawa jatah anggaran contoh. Kategori tetap tersedia, tetapi pagunya 0 dan hanya berubah setelah Anda menyimpannya.',
    ],
  },
  {
    version: '1.4.6',
    date: '26 November 2026',
    title: 'Versi Aplikasi Ikut Terbarui Otomatis',
    highlights: [
      'Nomor Versi Tidak Lagi Ditulis Manual: Versi di menu Pengaturan kini dibaca langsung dari entri Patch Notes terbaru, jadi angkanya selalu sama dengan pembaruan yang sedang terpasang.',
      'Label Channel Ikut Menyesuaikan: Keterangan di belakang versi (misalnya EAS Preview) diambil dari channel update yang aktif, bukan teks tetap.',
    ],
  },
  {
    version: '1.4.5',
    date: '26 November 2026',
    title: 'Daftar Sumber Dana Lebih Rapi',
    highlights: [
      'Satu Dompet Satu Baris: Pilihan dompet / rekening di Atur Target Pagu kini tersusun sebagai daftar baris penuh, bukan chip berselang-seling lebar. Setiap baris menampilkan nama dompet di kiri dan nominalnya sejajar di kanan.',
      'Lebih Mudah Dibandingkan: Semua baris punya lebar, tinggi, dan jarak yang sama, sehingga saldo tiap dompet bisa dipindai dari atas ke bawah tanpa terpotong.',
    ],
  },
  {
    version: '1.4.4',
    date: '26 November 2026',
    title: 'Chip Sumber Dana Tidak Terpotong Lagi',
    highlights: [
      'Baris Chip Rapi di Atur Target Pagu: Pilihan dompet / rekening tidak lagi berderet ke samping sampai terpotong di tepi kanan. Chip kini turun ke baris berikutnya bila tidak muat, jadi nama dompet dan nominalnya selalu terbaca utuh.',
      'Nama Dompet Panjang Tetap Terbaca: Teks di dalam chip menyesuaikan lebar modal, sehingga nominal tidak terpotong di layar sempit.',
    ],
  },
  {
    version: '1.4.3',
    date: '26 November 2026',
    title: 'Pemilih Tanggal Kalender di Atur Target Pagu',
    highlights: [
      'Tanggal Mulai & Selesai Kini Pakai Kalender: Mengganti kolom ketik manual "YYYY-MM-DD" dengan kalender sentuh. Ketuk kolom tanggal, pilih hari di kalender, dan tanggal langsung terisi.',
      'Format Tanggal Lebih Mudah Dibaca: Tanggal tampil sebagai dd/mm/yyyy dengan ikon kalender di sisi kanan, bukan lagi format database.',
      'Rentang Selalu Masuk Akal: Bila tanggal mulai dipilih melewati tanggal selesai, tanggal selesai ikut menyesuaikan, dan sebaliknya.',
    ],
  },
  {
    version: '1.4.2',
    date: '26 November 2026',
    title: 'Transisi Menu Tambah Lebih Tenang',
    highlights: [
      'Hilangkan Efek Memantul: Panel aksi cepat (Pindai Struk, Transfer Dompet, Pemasukan, Pengeluaran) tidak lagi naik-turun dengan spring. Kini memakai satu gerak singkat 160ms berupa fade dengan geser 10px dan easing quad.',
      'Animasi Tutup Benar-Benar Jalan: Modal tetap terpasang selama transisi keluar, sehingga menutup menu terasa mulus dan tidak patah lagi.',
      'Umpan Balik Tekan Lebih Halus: Tombol (+) di tab bar dan tombol (x) pada menu aksi kini mengecil dengan easing 120ms, tidak berubah seketika.',
    ],
  },
  {
    version: '1.4.1',
    date: '26 November 2026',
    title: 'Target Pagu Anggaran Tersimpan Permanen',
    highlights: [
      'Perbaikan Target Pagu Kembali ke Default: Mengatasi masalah target pagu bulanan (nominal dan periode) yang kembali ke Rp 3.000.000 saat berpindah halaman. Pengaturan kini disimpan permanen di perangkat sehingga tetap sama ketika membuka kembali halaman Pagu Anggaran.',
      'Penyimpanan Periode & Dompet Sumber: Pilihan metode periode (hitungan hari atau rentang kalender), tanggal mulai/selesai, serta dompet sumber dana ikut tersimpan bersama target pagu.',
      'Alokasi Kategori Tetap Akurat: Perhitungan persentase alokasi kategori kini selalu memakai target pagu tersimpan, bukan angka default, sehingga nominal alokasi tidak berubah setelah aplikasi dibuka ulang.',
    ],
  },
  {
    version: '1.4.0',
    date: '21 November 2026',
    title: 'Optimasi Fleksibilitas Tipografi & Penyesuaian Ruang Teks Nominal',
    highlights: [
      'Penyesuaian Descender Tipografi Input Transaksi: Mengatasi ekor huruf "p" pada nominal input transaksi (seperti "Rp 7.000") yang terpotong di layar HP Android dengan penambahan lineHeight: 48, includeFontPadding: false, marginVertical seimbang, dan auto-scaling (adjustsFontSizeToFit) agar angka nominal besar maupun kecil tampil sempurna tanpa terpotong.',
      'Pill Filter Transaksi Horizontal Fleksibel: Menjadikan deretan tombol filter jenis transaksi (Semua, Pengeluaran, Pemasukan, Transfer) dapat digulir horizontal (horizontal ScrollView) dengan padding rapi sehingga tidak lagi terpotong di tepi layar ponsel kecil.',
      'Pemisahan & Fleksibilitas Baris Ringkasan Pagu: Mengatasi teks nominal yang saling menabrak antara "Dialokasikan Rp..." dan "Aman Rp.../hari" di kartu Target Pagu Bulanan dengan penambahan gap, flexWrap: wrap, flexShrink: 1, serta auto-scaling (adjustsFontSizeToFit) agar angka nominal besar tetap terbaca rapi.',
      'Penyesuaian Fleksibilitas Nominal Uang: Mengatasi pemotongan teks nominal (seperti pada "Rp" dan angka digit besar) di kartu Batas Aman Belanja dengan penambahan lineHeight yang seimbang, includeFontPadding false, dan auto-scaling (adjustsFontSizeToFit).',
      'Penyelarasan Spasi Header Beranda: Menjaga jarak vertikal yang proporsional antara label informasi, nominal utama, dan subteks rekomendasi belanja harian.',
    ],
  },
  {
    version: '1.3.9',
    date: '9 November 2026',
    title: 'Harmonisasi Kontras Mode Terang & Rapi Lembut Modal Input Transaksi',
    highlights: [
      'Sinkronisasi Warna Tombol (+) Tab Bar: Mengubah warna tombol (+) squircle di tab bar dan menu aksi cepat yang sebelumnya terkunci biru gradien statis menjadi dinamis mengikuti warna preset tema aktif (Emerald Forest hijau, Sapphire biru, Obsidian perak/charcoal, Terracotta oranye).',
      'Harmonisasi Kontras Mode Terang: Mengganti gradien header biru pekat yang kontras tajam menjadi gradien langit lembut (#E0F2FE -> #F8FAFC) yang menyatu alami dengan kartu putih dan teks gelap berstandar WCAG AAA.',
      'Optimasi Layout Modal Input Transaksi: Menghilangkan kartu asisten/analisis redundant yang mempersempit layar modal input, menyusun alur pengisian (Dompet -> Jenis -> Nominal -> Kategori -> Catatan -> Keypad) secara teratur dan lapang.',
      'Proporsi Tipografi Nominal Input: Menyesuaikan ukuran angka nominal menjadi 38px dengan tracking proporsional sehingga tampak seimbang dan tidak lagi menabrak elemen lainnya.',
    ],
  },
  {
    version: '1.3.8',
    date: '9 November 2026',
    title: 'Redesain Kompak Multi-Kolom Web & Pintasan Mandiri Tiap Tab (Kippo Aesthetic)',
    highlights: [
      'Toolbar Riwayat Transaksi Ramping: Memangkas 4 tumpukan baris kontrol yang sesak menjadi bilah pencarian terintegrasi dan pil filter ringkas. Tombol mode Harian/Bulanan kini menyatu rapi di baris judul.',
      'Baris Mutasi Transaksi Bebas Sesak: Menghilangkan pengulangan tanggal redundant pada setiap item dan tombol teks hapus mentah yang memakan ruang vertikal. Baris transaksi kini bersih, lapang, dan berfokus pada nama kategori, catatan/dompet, serta nominal tabular besar.',
      'Penyempurnaan Squircle (+) Tab Bar: Memperbaiki pembungkus tombol squircle tengah dengan radius presisi dan latar transparan, menghilangkan artefak sudut kotak hitam di web.',
      'Navigasi Tombol Profil Mulus: Mengetuk tombol profil di beranda kini langsung beralih ke tab Pengaturan utama yang lapang secara mulus tanpa memicu dialog popup terpotong.',
      'Header Tanggal pada Tab Semua: Mode tampilan "Semua" di Riwayat Transaksi kini selalu dikelompokkan dengan header tanggal yang rapi dan konsisten.',
      'Eliminasi Teks Berlebih di Pengaturan: Menghapus semua paragraf penjelasan panjang, bullet points tutorial, dan catatan petunjuk yang membuat layar sesak. Tampilan kini bersih, lapang, dan minimalis ala iOS/Kippo.',
      'Perombakan Total Pagu Anggaran: Mengganti kartu analitis ganda yang padat teks dengan 1 kartu ringkasan target pagu bersih. Kartu kategori belanja kini berdesain squircle 1-tap tanpa tombol ganda kecil yang menumpuk.',
    ],
  },
  {
    version: '1.3.7',
    date: '9 November 2026',
    title: 'Penyempurnaan 1:1 Kippo, Mode Gelap Mewah & Bahasa Indonesia',
    highlights: [
      'Penyelarasan Bahasa Indonesia & Copywriting Bersih: Mengembalikan seluruh teks (modal pencatatan, menu aksi cepat, header beranda, tombol aksi) ke Bahasa Indonesia yang lugas dan bersahabat.',
      'Perombakan Total Mode Gelap (Deep Midnight & Ambient Aurora): Mengganti warna gelap muram dan garis border tebal lama menjadi velvety deep space dengan frosted glass hairline border, kartu mengambang halus, teks putih berdefinisi tajam, dan gradien aurora yang mewah.',
      'Menu Aksi Cepat Fungsional & Shortcut Pindai Struk: Menggantikan tombol non-fungsional dengan tombol "Pindai Struk" langsung ke kamera OCR serta aksi transfer dompet, pemasukan, pengeluaran, dan tambah kategori.',
      'Penyederhanaan Layout Beranda (Bebas Sesak): Menghilangkan penumpukan tombol fitur yang ramai di beranda, menjaga estetika lapang Kippo dengan Batas Aman Belanja, Saldo Keseluruhan, Kategori Anggaran, dan Aktivitas Terkini terbuka.',
      'Pemisahan Fitur Bersih per Halaman: Setiap halaman (Pagu, Transaksi, Tabungan & Hutang, Statistik, Pengaturan) berdiri mandiri dengan pintasan aksi yang relevan pada modulnya masing-masing.',
      'Perbaikan Syntax Splash Screen Web: Memperbaiki kendala syntax pada overlay splash web sehingga kompilasi dan render berjalan mulus.',
    ],
  },
  {
    version: '1.3.6',
    date: '9 November 2026',
    title: 'Redesain Antarmuka Bersih & Lapang (Kippo UI Experience)',
    highlights: [
      'Desain Visual Bersih & Ringan (Inspirasi Kippo): Seluruh antarmuka dirombak agar tidak sesak, dengan spasi lega, tipografi besar elegan, dan kartu saldo mengambang yang modern.',
      'Nominal Safe to Spend Menonjol: Indikator batas belanja aman harian kini tampil bersih di bagian atas layar dengan micro-copy pintar.',
      'Kategori Anggaran Horizontal (Carousel Cards): Slider kartu mini anggaran interaktif menggantikan tampilan daftar vertikal yang padat.',
      'Navigasi Minimalis Ramping & Speed Dial (+): Bottom bar mengadopsi ikon-ikon ramping persis Kippo dengan tombol (+) squircle yang memunculkan menu aksi melayang (Catat Pengeluaran, Pemasukan, Transfer, dan Kategori).',
      'Harmonisasi Palet Warna Tema & Splash Screen: Warna latar dan splash screen kini bersih, terang, dan lapang di mode terang/gelap pada seluruh 4 preset tema (Emerald Forest, Royal Sapphire, Midnight Obsidian, Nordic Terracotta).',
    ],
  },
  {
    version: '1.3.5',
    date: '4 November 2026',
    title: 'Persistensi Sesi Login Mobile & Dialog Pemilihan Akun Google',
    highlights: [
      'Penyimpanan Sesi Login Permanen di Mobile: Memperbaiki adapter persistensi Firebase Auth dengan implementasi custom AsyncStorage Persistence khusus Android/iOS. Sesi login Anda kini tidak akan ter-logout otomatis saat aplikasi ditutup atau dimatikan.',
      'Dialog Pemilihan Akun Google: Menambahkan parameter pemilihan akun (select_account) pada alur Google Sign-In, sehingga Anda dapat langsung memilih akun Google yang tersimpan di perangkat tanpa diminta mengetik email dan password secara manual.',
      'Perbaikan Login Google di Web: Mengatasi error auth/argument-error saat login via popup di browser web lokal dengan menyertakan resolver popup bawaan Firebase.',
    ],
  },
  {
    version: '1.3.4',
    date: '2 November 2026',
    title: 'Umpan Balik Getaran Native (Haptic & Vibration) & Pengujian Respon',
    highlights: [
      'Getaran Respon Native Universal: Menambahkan integrasi Vibration native Android/iOS pada keypad angka modal transaksi, sehingga setiap ketukan angka memberikan getaran taktil nyata yang responsif di semua tipe smartphone.',
      'Getaran Harmonis Simpan Transaksi: Getaran pola ganda (success vibration) bersamaan dengan nada audio kristal saat transaksi berhasil disimpan.',
      'Tombol Uji Coba Getaran di Pengaturan: Anda kini dapat langsung mencoba dan merasakan perbedaan getaran ketukan keypad dan getaran simpan mutasi langsung dari menu Pengaturan > Notifikasi & Respon.',
    ],
  },
  {
    version: '1.3.3',
    date: '2 November 2026',
    title: 'Persistensi Tema & Sinkronisasi Warna Splash Screen Native',
    highlights: [
      'Penyimpanan Tema Permanen di HP (AsyncStorage): Memperbaiki bug di mana warna tema (Forest, Sapphire, Obsidian, Terracotta) dan mode gelap/terang kembali ke default setelah aplikasi ditutup. Preferensi kini tersimpan permanen di penyimpanan native perangkat.',
      'Splash Screen Mengikuti Warna Tema: Splash screen pembuka aplikasi kini membaca preset tema tersimpan secara sinkron sebelum overlay menghilang, sehingga warna latar dan ikon splash selalu serasi dengan tema yang Anda pilih.',
      'Persistensi Mata Uang & Valuta: Pilihan mata uang (IDR, USD, EUR, SGD, JPY) kini juga tersimpan permanen di perangkat tanpa ter-reset saat aplikasi di-close.',
    ],
  },
  {
    version: '1.3.2',
    date: '2 November 2026',
    title: 'Desain Input Transaksi Terintegrasi & Penyempurnaan Riwayat Transaksi',
    highlights: [
      'Input Transaksi Terintegrasi Baru: Tata letak baru yang modern dan ergonomis dengan header ringkas, grid kategori 4-kolom yang luas, input nominal besar, dan baris catatan terpadu shortcut scanner struk.',
      'Keypad Angka Bawaan (Built-in Numeric Keypad): Mengetik angka kini instan menggunakan keypad bawaan aplikasi lengkap dengan tombol "000", tombol shortcut tanggal ("Hari ini" / picker), serta tombol simpan centang (✓) tanpa perlu memunculkan keyboard sistem yang menggeser layar.',
      'Perbaikan Riwayat Transaksi: Nama kategori asli kini selalu tampil sebagai judul utama transaksi, avatar inisial digantikan dengan ikon grafis kategori berwarna, dan catatan transaksi tampil rapi di baris kedua.',
      'Modal Rincian Transaksi Lengkap: Mengetuk item riwayat transaksi kini membuka kartu detail utuh untuk membaca catatan panjang tanpa terpotong kaku, info dompet sumber/tujuan, serta opsi hapus yang aman.',
    ],
  },
  {
    version: '1.3.1',
    date: '31 Oktober 2026',
    title: 'Desain Minimalis Modern Pagu Anggaran & Bottom Sheet Sticky Footer',
    highlights: [
      'Bottom Sheet Input Transaksi Sticky Footer: Tombol "Simpan Transaksi" dan "Batal" pada modal input pemasukan/pengeluaran/transfer kini diposisikan tetap di bawah (Sticky Action Footer). Pengguna dapat langsung menekan tombol simpan seketika tanpa perlu scroll ke bawah.',
      'Bottom Sheet Atur Pagu Sticky Footer: Tombol "Terapkan Target" dan "Batal" pada pengaturan pagu keseluruhan serta pagu kategori juga dibuat sticky di dasar modal.',
      'Perombakan Hero Card Pagu Anggaran: Menghilangkan penumpukan chip dompet yang ramai dari kartu utama menjadi indikator saldo ringkas yang elegan, lapang, dan bernafas.',
      'Banner Evaluasi Finansial Minimalis: Mengganti kotak insight yang terlalu mencolok dengan status bar tipis, bersih, dan proporsional sesuai kaidah antislop.',
      'Tata Letak Kartu Kategori Bernafas: Memberikan whitespace yang cukup pada kartu kategori belanja dengan pembatasan teks rapi agar tidak saling bertabrakan di layar ponsel sempit.',
    ],
  },
  {
    version: '1.3.0',
    date: '30 Oktober 2026',
    title: 'Arsitektur State Reaktif Real-Time & Konversi Kurs Valuta Dinamis',
    highlights: [
      'Arsitektur Data Reaktif Tanpa Sync Manual: Menghilangkan kebutuhan tombol Sync atau reload. Setiap transaksi (pemasukan, pengeluaran, transfer), perubahan dompet, dan penambahan/penghapusan kategori kini langsung tampil di layar seketika (0 ms) melalui React Context Store global.',
      'Optimistic State Updates: Saldo dompet, daftar transaksi, dan pagu langsung diperbarui di memori aplikasi sebelum dan bersamaan dengan penyimpanan aman ke SQLite lokal serta Cloud Firestore secara background.',
      'Konversi Kurs Valuta Dinamis & Akurat: Mengganti sistem simbol statis dengan mesin konversi nilai tukar riil (ExchangeRateService). Mengubah mata uang (USD, EUR, SGD, JPY, IDR) kini secara otomatis menghitung konversi angka riil berbasis kurs pasar harian, bukan sekadar mengganti simbol mata uang.',
      'Sistem Caching Kurs & Offline Resilient: Nilai tukar kurs diambil secara otomatis dan disimpan di cache perangkat selama 1 jam, serta memiliki fallback nilai tukar terkalibrasi sehingga tetap berfungsi sempurna saat offline.',
    ],
  },
  {
    version: '1.2.9',
    date: '29 Oktober 2026',
    title: 'Alur Pagu Berbasis Saldo Dompet, Date Picker Kalender & Sinkronisasi Paralel',
    highlights: [
      'Alur Pagu Berbasis Saldo Dompet Nyata: Menentukan anggaran kini diawali dengan memilih sumber dana (Dompet/Rekening tertentu atau Semua Dompet). Nominal pagu otomatis dibatasi dan tidak dapat melebihi saldo awal yang tersedia di dompet.',
      'Alokasi Anggaran ke Kategori Belanja: Dari total pagu yang telah ditetapkan sesuai saldo dompet, dana dialokasikan ke masing-masing pos kategori pengeluaran (baik secara persentase % maupun nominal Rp) dengan kalkulator real-time.',
      'Pilihan Date Picker & Multi Rentang Pagu: Penentuan periode pagu anggaran kini mendukung pemilihan rentang kalender (Tanggal Mulai s/d Tanggal Selesai) lengkap dengan preset Bulan Ini, Siklus Gajian (25-25), dan 30 Hari Ke Depan.',
      'Perbaikan Simpan Transaksi Instan: Pencatatan pemasukan, pengeluaran, dan transfer kini tersimpan secara paralel ke SQLite lokal dan Cloud Firestore, saldo langsung berubah seketika tanpa delay.',
      'Sinkronisasi Nol-kan Saldo Terjamin: Aksi "Nol-kan Saldo" kini otomatis tersinkronisasi seketika ke database lokal SQLite dan Cloud Firestore.',
      'Notifikasi Persisten & Evaluasi Pagu: Status toggle notifikasi kini tersimpan permanen di perangkat. Cakupan notifikasi diperluas: pengingat malam 20:00, evaluasi ritme belanja harian, dan peringatan pagu hampir habis (≥80%).',
      'Kelola Akun & Dompet Mandiri: Pengguna dapat menambah rekening/dompet baru, mengubah saldo, nama, tipe, warna, menghapus dompet, serta memilih akun mana saja yang aktif dan tampil di beranda.',
      'Tambah & Hapus Kategori Pagu: Kategori pengeluaran kini dapat ditambah langsung dengan tombol "+ Kategori" di layar Pagu Anggaran dan dihapus dengan tombol "Hapus Kategori Ini".',
      'Penyatuan Kategori Pagu: Menghilangkan redundansi antara pagu aktif dan semua kategori menjadi satu daftar terpadu yang bersih.',
      'Bottom Sheet Interaktif: Semua bottom sheet kini dapat ditutup dengan mengetuk area luar/latar belakang, menekan tombol tutup, atau swipe.',
    ],
  },
  {
    version: '1.2.8',
    date: '29 Oktober 2026',
    title: 'Sesi Login Permanen & Bottom Bar Safe Area Adaptif',
    highlights: [
      'Sesi Login Permanen (Auto-Login): Mengaktifkan AsyncStorage persistence pada Firebase Auth sehingga saat aplikasi ditutup dan dibuka kembali, pengguna tetap login dan tidak perlu login ulang.',
      'Perbaikan Tab Bar Safe Area: Bilah navigasi bawah otomatis terangkat dan menyesuaikan insets layar agar tidak menutupi tombol navigasi 3-tombol HP.',
      'Integrasi Pagu di Tab Utama: Pagu Anggaran kini berada di bilah tab bawah, sedangkan Statistik Keuangan dapat diakses lewat shortcut header atas beranda.',
      'Sistem Catatan Pembaruan Terjamin: Modal catatan pembaruan selalu otomatis muncul menyambut pengguna setiap kali aplikasi mendapatkan rilis versi baru.',
    ],
  },
  {
    version: '1.2.7',
    date: '28 Oktober 2026',
    title: 'Perbaikan Intent Filter & Redirect Google Sign-In Native',
    highlights: [
      'Penyesuaian Safe Area Bottom Bar: Memperbaiki bilah tab navigasi bawah agar tidak bertabrakan dengan bilah tombol navigasi sistem Android (3 tombol / gesture bar) menggunakan insets dinamis.',
      'Restrukturisasi Bottom Bar: Memindahkan Pagu Anggaran ke bilah navigasi utama menggantikan Statistik untuk kemudahan pemantauan batas pengeluaran harian.',
      'Akses Cepat Statistik: Tombol Statistik & Laporan Analisis kini ditempatkan di header atas beranda.',
      'Intent Filter Native Android: Mendaftarkan skema Reversed Client ID ke AndroidManifest sehingga callback otorisasi Google dari browser langsung dialihkan kembali ke aplikasi secara mulus.',
      'Auto-Login & Redirect Beranda: Menghilangkan masalah tersangkut di halaman Google.com setelah login berhasil.',
      'Peningkatan Versi Build: Naik ke versi 1.2.7 (Version Code 4).',
    ],
  },
  {
    version: '1.2.6',
    date: '27 Oktober 2026',
    title: 'Dukungan Penuh Google Sign-In di HP Android',
    highlights: [
      'Login Google Native Android & iOS: Mengintegrasikan expo-auth-session dan Google IdToken provider sehingga pengguna di ponsel Android dapat login dengan akun Google tanpa error popup.',
      'Konversi Kredensial Firebase: Mengonversi Google ID Token ke kredensial Firebase Auth secara instan dan aman.',
      'Peningkatan Versi Build: Naik ke versi 1.2.6 (Version Code 3).',
    ],
  },
  {
    version: '1.2.5',
    date: '27 Oktober 2026',
    title: 'Deteksi Otomatis Pembaruan Aplikasi',
    highlights: [
      'Modal Otomatis Catatan Pembaruan: Setiap kali aplikasi mendapatkan pembaruan atau versi baru, sistem otomatis memunculkan modal Catatan Pembaruan saat pengguna masuk kembali.',
      'Pelacakan Versi Berbasis Penyimpanan: Menggunakan AsyncStorage untuk menyimpan versi terakhir yang dilihat pengguna sehingga modal tidak mengganggu berulang-ulang untuk versi yang sama.',
      'Peningkatan Keterbacaan & Kontras: Teks dan angka di seluruh kartu saldo utama kini selalu kontras tinggi di mode terang maupun gelap.',
      'Perbaikan Splash Screen Native: Menggunakan icon.png bertema transparan tanpa latar putih pada konfigurasi expo-splash-screen Android.',
      'Proteksi Autentikasi Mobile: Mencegah crash undefined is not a function pada platform mobile dengan membatasi metode popup hanya untuk web browser.',
    ],
  },
  {
    version: '1.2.4',
    date: '27 Oktober 2026',
    title: 'Dukungan EAS Update (OTA - Over-The-Air)',
    highlights: [
      'Pembaruan Instan Tanpa Install Ulang APK: Mengintegrasikan expo-updates dan EAS Update branch channel.',
      'Auto-Update di Latar Belakang: Perubahan desain UI, perbaikan bug, dan penambahan fitur JS langsung tersinkronisasi otomatis ke aplikasi pengguna saat dibuka.',
      'Konfigurasi Runtime Version: Pengikatan versi aplikasi dinamis berbasis runtime policy appVersion.',
      'Perbaikan Path Sinkronisasi Cloud: Mengarahkan sinkronisasi manual database lokal ke sub-koleksi pengguna yang terisolasi dengan aman (users/{uid}/...).',
      'Peningkatan Kontras Hero Card: Memperbaiki keterbacaan teks label, angka pengeluaran, dan batas aman pada kartu saldo utama agar selalu tajam dan kontras di semua mode.',
    ],
  },
  {
    version: '1.2.3',
    date: '27 Oktober 2026',
    title: 'Penanganan Kesalahan Firestore & Keamanan Data',
    highlights: [
      'Penanganan Error Listener Cloud: Listener realtime Firestore kini dilengkapi penangkap error permission-denied yang elegan sehingga aplikasi tetap stabil saat izin database belum dipublikasikan.',
      'Optimasi Kinerja Snapshot: Menghilangkan uncaught exception listener pada koneksi web.',
    ],
  },
  {
    version: '1.2.2',
    date: '27 Oktober 2026',
    title: 'Rekap Harian & Bulanan serta Sinkronisasi Tema Penuh',
    highlights: [
      'Rekap Mutasi Harian: Pengelompokan transaksi otomatis per tanggal lengkap dengan akumulasi pengeluaran dan pemasukan harian.',
      'Rekap Mutasi Bulanan: Pengelompokan transaksi per bulan dengan total arus kas bersih.',
      'Sinkronisasi Warna Badge & Font: Warna avatar inisial, teks mutasi, dan indikator status otomatis adaptif terhadap preset tema aktif.',
      'Konfigurasi APK Android: Pendaftaran identitas com.company.amyoney dan integrasi google-services.json.',
    ],
  },
  {
    version: '1.2.1',
    date: '27 Oktober 2026',
    title: 'Multi-Mata Uang Global & Favicon Dinamis',
    highlights: [
      'Reaktivitas Kurs Real-Time: Perubahan mata uang di pengaturan (IDR, USD, EUR, SGD, JPY) langsung mengonversi seluruh angka di beranda, tabungan, dan pagu.',
      'Favicon Base64 Data URI: Tampilan logo favicon di tab browser kini selalu muncul dan warnanya berubah dinamis sesuai tema yang dipilih.',
      'Deteksi Jaringan Cerdas: Modal otomatis yang memicu sinkronisasi data lokal ke Firebase saat perangkat kembali online.',
    ],
  },
  {
    version: '1.2.0',
    date: '27 Oktober 2026',
    title: 'Smart Receipt Scanner & Kustomisasi Penuh',
    highlights: [
      'Pindai Struk Belanja Otomatis (OCR): Ambil foto atau unggah nota struk belanja untuk mengisi nominal, tanggal, dan catatan transaksi secara instan.',
      'Sistem Tema & Kurs: Pilihan Mode Terang, Gelap, dan Sistem, serta dukungan multi-mata uang (IDR, USD, EUR, SGD, JPY).',
      'Pilihan Palet Aksen Fintech: Emerald Forest, Royal Sapphire, Midnight Obsidian, dan Nordic Terracotta.',
      'Mode Tamu Bijak: Mode tamu offline untuk pencatatan kas harian dengan proteksi fitur akun.',
      'Audio & Notifikasi: Suara konfirmasi transaksi kristal dan pengingat harian pada jam 20:00.',
      'Ikon Vektor Standar: Navigasi dan tombol kini menggunakan Ionicons resmi tanpa karakter emoji.',
    ],
  },
  {
    version: '1.1.0',
    date: '27 Oktober 2026',
    title: 'Integrasi Firebase & Navigasi 5-Posisi',
    highlights: [
      'Sinkronisasi Realtime Cloud Firestore untuk pengguna login.',
      'Persistent Bottom Bar dengan 5 posisi dan tombol aksi elevated center (+).',
      'Desain identitas brand khas Amyoney dengan palet Deep Forest Green dan Fresh Lime.',
    ],
  },
];

interface PatchNotesModalProps {
  visible: boolean;
  onClose: () => void;
}

export function PatchNotesModal({ visible, onClose }: PatchNotesModalProps) {
  const { colors } = useAppTheme();

  return (
    <Modal visible={visible} transparent={true} animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.container, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <ThemedText style={[styles.modalTitle, { color: colors.text }]}>
                Catatan Pembaruan
              </ThemedText>
              <ThemedText style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                Riwayat fitur dan peningkatan Amyoney
              </ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup Catatan Pembaruan"
              style={[styles.closeBtn, { backgroundColor: colors.backgroundSelected }]}
              onPress={onClose}
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>

          {/* List Patch Notes */}
          <ScrollView contentContainerStyle={styles.scrollList} showsVerticalScrollIndicator={false}>
            {APP_PATCH_NOTES.map((patch, idx) => (
              <View
                key={patch.version}
                style={[
                  styles.patchCard,
                  { backgroundColor: colors.backgroundSelected, borderColor: colors.border },
                  idx < APP_PATCH_NOTES.length - 1 && { marginBottom: 16 },
                ]}
              >
                <View style={styles.patchHeaderRow}>
                  <View style={[styles.versionBadge, { backgroundColor: colors.brandPrimary }]}>
                    <ThemedText style={styles.versionBadgeText}>v{patch.version}</ThemedText>
                  </View>
                  <ThemedText style={[styles.patchDate, { color: colors.textSecondary }]}>
                    {patch.date}
                  </ThemedText>
                </View>

                <ThemedText style={[styles.patchTitle, { color: colors.text }]}>
                  {patch.title}
                </ThemedText>

                <View style={styles.highlightList}>
                  {patch.highlights.map((h, hIdx) => (
                    <View key={hIdx} style={styles.highlightRow}>
                      <Ionicons
                        name="checkmark-circle"
                        size={15}
                        color={colors.brandPrimary}
                        style={{ marginTop: 2, marginRight: 8 }}
                      />
                      <ThemedText style={[styles.highlightText, { color: colors.text }]}>
                        {h}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Tombol Tutup */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mengerti dan Tutup"
            style={[styles.bottomBtn, { backgroundColor: colors.brandPrimary }]}
            onPress={onClose}
          >
            <ThemedText style={styles.bottomBtnText}>Tutup Catatan</ThemedText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 22, 20, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  container: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '80%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollList: {
    paddingBottom: 10,
  },
  patchCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  patchHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  versionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  versionBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  patchDate: {
    fontSize: 11,
  },
  patchTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  highlightList: {
    gap: 6,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  highlightText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  bottomBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  bottomBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
