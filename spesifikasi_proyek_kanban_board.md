# Project Specification: Product Launch Q4 (Kanban Board)

Dokumen ini berisi spesifikasi tampilan dan fitur berdasarkan referensi desain untuk digunakan sebagai panduan pembuatan aplikasi web pemula di **Google Antigravity**.

---

## 1. Gambaran Umum Proyek
* **Nama Proyek:** Product Launch Q4 (Simple Kanban Task Tracker)
* **Kategori:** Aplikasi Web Manajemen Tugas (Frontend-only / Local Storage)
* **Tujuan:** Melatih pembuatan *layout* grid 3 kolom, komponen kartu (*card*), pengelolaan state tugas, dan penyimpanan lokal di browser.
* **Rekomendasi Tech Stack Pemula:** HTML5, Tailwind CSS (via CDN), dan Vanilla JavaScript (atau React + Vite).

---

## 2. Bedah Struktur & Elemen UI (Berdasarkan Desain)

### A. Container Utama
* Bentuk kartu besar berwarna putih bersih (`#FFFFFF`) dengan sudut membulat besar (`rounded-3xl`).
* Efek tumpukan (*layered card effect*) berwarna biru pastel lembut (`#D0DBFF` / `#E0E7FF`) di bagian atas dan sisi kiri belakang kartu utama, serta bayangan halus (*soft drop shadow*).

### B. Bagian Header
* **Sisi Kiri:**
  * **Judul Utama:** `"Product Launch Q4"` (Tebal/Bold, ukuran besar, warna hitam pekat).
  * **Subjudul / Metadata:** `"Marketing Campaign • 12 tasks remaining"` (Ukuran lebih kecil, warna abu-abu netral).
* **Sisi Kanan:**
  * **Avatar Group:** 4 lingkaran berwarna solid yang saling bertumpuk sedikit (*overlapping circles*) mewakili anggota tim:
    1. Pink (`#F4258C`)
    2. Biru (`#2B7FFF`)
    3. Hijau (`#00C853`)
    4. Kuning/Oranye (`#F5A623`)

### C. Area Papan Kanban (Grid 3 Kolom)
Terbagi menjadi 3 kolom sejajar (*responsive*: 1 kolom di HP, 3 kolom di layar desktop):
1. **To Do**
2. **In Progress**
3. **Done**

### D. Komponen Kartu Tugas (*Task Card*)
Setiap kolom berisi daftar kartu dengan spesifikasi:
* **Container Kartu:** Latar putih (`#FFFFFF`), border tipis abu-abu terang, sudut membulat (`rounded-xl`), dan *subtle shadow* di bagian bawah/kanan.
* **Judul Tugas:** Contoh `"Task 1"`, `"Task 2"`, dst. (Teks semi-bold hitam).
* **Tenggat Waktu (*Due Date*):** Contoh `"Due in 1 days"`, `"Due in 2 days"` (Teks kecil abu-abu).
* **Tag / Label Kategori:** Badge kecil di bagian bawah kartu bertuliskan `"Design"` dengan latar ungu/biru muda pastel (`#E0E7FF`) dan teks biru/indigo (`#4F46E5`).

---

## 3. Ide Fitur Interaktif Bertahap (Untuk Latihan)
Agar tidak langsung rumit, kembangkan dalam 3 tahap:
1. **Tahap 1 (Tampilan Statis):** Membuat tampilan persis seperti desain di atas menggunakan HTML & Tailwind CSS.
2. **Tahap 2 (Interaktivitas Dasar):** Menambahkan tombol `+ Add Task`, fitur hapus tugas, dan tombol pindah status (`To Do` $\rightarrow$ `In Progress` $\rightarrow$ `Done`) atau *drag-and-drop*.
3. **Tahap 3 (Penyimpanan Lokal):** Menyimpan perubahan data ke `localStorage` browser dan membuat angka `"12 tasks remaining"` terhitung otomatis sesuai jumlah tugas yang belum selesai.

---

## 4. Prompt Siap Pakai untuk Google Antigravity

Salin dan tempel *prompt* di bawah ini ke chat agen di Google Antigravity:

```text
Buatkan aplikasi web Kanban Board sederhana bernama "Product Launch Q4" menggunakan satu file index.html dengan Tailwind CSS (CDN) dan Vanilla JavaScript.

Gunakan spesifikasi desain berikut:
1. Latar belakang halaman abu-abu sangat terang, dengan container utama putih ber-border radius besar (rounded-3xl) yang memiliki aksen layer berwarna biru pastel di bagian atas dan kirinya.
2. Header di bagian atas:
   - Kiri: Judul "Product Launch Q4" dan subjudul "Marketing Campaign • [jumlah] tasks remaining" (angka otomatis menghitung task di kolom To Do dan In Progress).
   - Kanan: 4 avatar lingkaran berwarna pink, biru, hijau, dan kuning yang saling bertumpuk.
3. Grid 3 kolom: "To Do", "In Progress", dan "Done".
4. Setiap task card memiliki background putih, border tipis, sudut membulat, judul task (contoh: "Task 1"), keterangan waktu ("Due in 1 days"), dan badge label "Design" berwarna ungu/biru pastel.
5. Tambahkan fitur interaktif sederhana:
   - Tombol "+ Add Task" untuk menambah task baru (input judul, tenggat hari, dan kategori).
   - Tombol panah atau fitur drag-and-drop untuk memindahkan kartu antar kolom (To Do, In Progress, Done).
   - Simpan semua data ke localStorage agar tidak hilang saat halaman di-refresh, serta isi dengan 6 data awal (Task 1 sampai Task 6) sebagai contoh default.

Jelaskan secara singkat struktur kode yang kamu buat setelah selesai.
```