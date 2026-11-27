# Jadwal & Keuangan - Aplikasi Web Pribadi

Aplikasi web pribadi (*single user*) yang menggabungkan manajemen jadwal kegiatan dan pencatatan keuangan harian dalam satu tempat terintegrasi. Dibangun menggunakan Python 3.11+, Flask, SQLite (SQLAlchemy), Jinja2, serta HTML/CSS/JavaScript murni tanpa framework JS yang berat, didukung oleh FullCalendar dan Chart.js via CDN.

---

## 🌟 Fitur Utama

### 1. 📅 Modul Jadwal Kegiatan
- **CRUD Kegiatan Lengkap**: Judul, tanggal, jam mulai, jam selesai, lokasi/deskripsi, status (belum/selesai), dan aturan pengulangan.
- **Tampilan Kalender Bulanan**: Menggunakan FullCalendar dengan penanda kegiatan dan kemampuan navigasi bulan/minggu.
- **Agenda Harian**: Tampilan runtut berdasarkan jam mulai dengan opsi centang status langsung (*toggle* belum/selesai).
- **Validasi Cerdas**:
  - Jam selesai otomatis divalidasi tidak boleh lebih awal dari jam mulai.
  - Deteksi bentrok waktu dengan kegiatan lain pada hari yang sama disertai dialog konfirmasi.
- **Kegiatan Berulang**: Dukungan pengulangan harian, mingguan, dan bulanan yang otomatis diekspansi pada kalender dan agenda.
- **Pengingat Browser (Web Notification)**: Notifikasi pop-up otomatis X menit (5, 10, 15, 30, 60 menit) sebelum kegiatan dimulai.

### 2. 💰 Modul Catatan Keuangan
- **CRUD Pengeluaran**: Input cepat dengan nominal (Rupiah), kategori, tanggal, dan catatan singkat.
- **Kategori Bawaan & Kustom**: Kategori default (*Makan, Belanja, Transport, Tagihan, Hiburan, Lainnya*) otomatis dibuat pada saat pertama kali dijalankan (*auto-seed*), serta dapat ditambah, diubah warnanya, dan dihapus.
- **Ringkasan Total Real-Time**: Total pengeluaran per hari ini, minggu ini (Senin–Minggu), dan bulan ini.
- **Visualisasi Grafik (Chart.js)**:
  - *Doughnut Chart*: Persentase distribusi pengeluaran per kategori.
  - *Bar Chart*: Tren fluktuasi pengeluaran harian sepanjang bulan berjalan.
- **Filter & Pencarian**: Filter rentang tanggal, kategori, dan pencarian kata kunci di catatan/kategori.
- **Pemantauan Anggaran Bulanan (Budgeting)**: Batas anggaran total maupun per kategori dilengkapi progress bar dinamis:
  - Peringatan kuning jika terpakai `> 80%`.
  - Peringatan merah jika melebihi batas `> 100%`.
- **Ekspor CSV**: Unduh seluruh riwayat transaksi ke format CSV dengan BOM UTF-8 (kompatibel langsung dengan Microsoft Excel).

### 3. 🎨 Desain & Tema (Dark Mode)
- **Desain Bersih & Elegan**: Latar putih bersih, kartu putih dengan border abu-abu tipis dan bayangan lembut, teks abu gelap, dan aksen biru modern.
- **Mode Gelap Penuh (Dark Mode)**:
  - Tombol saklar (ikon matahari/bulan) di bilah navigasi.
  - Dibangun dengan CSS Variables (`:root` dan `[data-theme="dark"]`).
  - Preferensi tersimpan di `localStorage` dan otomatis mendeteksi tema sistem (*prefers-color-scheme*).
  - Skrip pencegah kedipan putih (*anti white-flash*) di `<head>`.
  - FullCalendar dan Chart.js otomatis menyesuaikan warna teks, latar, dan garis *grid* saat tema berganti.
- **Responsif Mobile-First**: Tampilan fleksibel dan nyaman diakses dari ponsel pintar maupun laptop/PC.

---

## 📁 Struktur Direktori

```text
project-antigrafiry/
├── app.py                      # File entri utama aplikasi Flask & inisialisasi database
├── models.py                   # Definisi model data SQLAlchemy (Category, Event, Expense, Budget, Setting)
├── requirements.txt            # Daftar pustaka dependensi Python
├── README.md                   # Dokumentasi instalasi dan panduan penggunaan
├── routes/                     # Modul Blueprint rute
│   ├── __init__.py             # Registrasi blueprint Flask
│   ├── views.py                # Rute render halaman HTML (Beranda, Jadwal, Keuangan, Pengaturan)
│   ├── api_events.py           # REST API CRUD kegiatan, agenda, kalender, validasi bentrok
│   ├── api_expenses.py         # REST API CRUD pengeluaran, ringkasan, grafik, ekspor CSV
│   ├── api_categories.py       # REST API CRUD kategori & seed bawaan
│   └── api_budgets.py          # REST API anggaran bulanan & preferensi sistem
├── templates/                  # Templat Jinja2 HTML
│   ├── base.html               # Kerangka utama, navbar, modal global, tema, dan toast
│   ├── dashboard.html          # Halaman Beranda (agenda hari ini, ringkasan biaya, pintasan)
│   ├── jadwal.html             # Halaman Kalender FullCalendar & Agenda Harian
│   ├── keuangan.html           # Halaman Transaksi, Grafik Chart.js, dan Kartu Anggaran
│   └── pengaturan.html         # Halaman Kelola Kategori, Batas Anggaran, dan Notifikasi
└── static/
    ├── css/
    │   └── style.css           # Desain tema terang/gelap, kartu, animasi, dan responsivitas
    └── js/
        ├── theme.js            # Pengatur tema dark/light, utilitas format Rupiah & tanggal ID
        ├── notifications.js    # Notifikasi pengingat kegiatan browser
        ├── dashboard.js        # Logika data halaman beranda
        ├── jadwal.js           # Integrasi FullCalendar, agenda harian, dan validasi waktu
        ├── keuangan.js         # Logika grafik Chart.js, filter transaksi, dan ekspor CSV
        └── pengaturan.js       # Logika kelola kategori, anggaran, dan notifikasi
```

---

## 🚀 Cara Instalasi & Menjalankan

### 1. Prasyarat
Pastikan Python 3.11 atau versi yang lebih baru telah terpasang di komputer Anda.

### 2. Instalasi Dependensi
Buka terminal / PowerShell di direktori proyek, lalu jalankan perintah berikut:

```bash
pip install -r requirements.txt
```

### 3. Menjalankan Aplikasi
Jalankan file utama aplikasi:

```bash
python app.py
```

Database SQLite lokal bernama `jadwal_keuangan.db` beserta kategori bawaan akan otomatis dibuat pada saat pertama kali aplikasi dijalankan.

### 4. Akses Web
Buka peramban (browser) Anda dan akses alamat:
```
http://127.0.0.1:5000
```
atau
```
http://localhost:5000
```

---

## 🔒 Privasi & Keamanan Data
Semua data tersimpan secara lokal di komputer Anda pada file `jadwal_keuangan.db` tanpa pengiriman data ke pihak ketiga. Anda dapat mencadangkan (*backup*) data kapan saja dengan menyalin file database tersebut.
