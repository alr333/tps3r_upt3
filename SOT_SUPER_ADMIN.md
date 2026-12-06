# SOT — Modul Super Admin (TPS3R Site Intelligence)

**Versi:** 1.0  
**Tanggal:** 6 Desember 2026  
**Status:** Disetujui untuk implementasi prototipe frontend berbasis role (`localStorage`)  
**Unit:** UPT III Pengelolaan Sampah Wilayah III Ciawi — Dinas Lingkungan Hidup Kabupaten Bogor

## 1. Tujuan Modul
Modul Super Admin menjadi pusat pengendalian akun pengguna, pembagian role dan hak akses, pengelolaan data master (alternatif, kriteria, bobot), konfigurasi parameter TOPSIS, pemantauan audit log, serta pengaturan identitas sistem.

## 2. Role dan Matriks Hak Akses Default
Sistem menggunakan tiga tingkatan role:
- **Super Admin:** Pemegang kendali tertinggi atas akun, role, hak akses, data master, konfigurasi TOPSIS, audit log, dan pengaturan sistem.
- **Admin:** Pengelola data operasional TPS3R (tambah/ubah kandidat, penilaian kriteria, menjalankan perhitungan TOPSIS, melihat hasil).
- **User:** Pengguna peninjau (melihat dashboard, daftar kandidat, nilai kriteria, bobot, dan hasil ranking tanpa mengubah data).

| Fitur / Aksi | Super Admin | Admin | User |
|---|:---:|:---:|:---:|
| Dashboard | ✓ | ✓ | ✓ |
| Melihat alternatif | ✓ | ✓ | ✓ |
| Menambah / mengubah alternatif | ✓ | ✓ | — |
| Menghapus alternatif | ✓ | — | — |
| Mengisi / mengubah penilaian kriteria | ✓ | ✓ | — |
| Mengelola definisi kriteria & atribut | ✓ | — | — |
| Mengatur bobot kriteria | ✓ | — | — |
| Menjalankan analisis TOPSIS | ✓ | ✓ | — |
| Melihat hasil ranking & ekspor | ✓ | ✓ | ✓ |
| Manajemen pengguna | ✓ | — | — |
| Manajemen role & hak akses | ✓ | — | — |
| Melihat audit log | ✓ | — | — |
| Pengaturan sistem | ✓ | — | — |

## 3. Batasan Arsitektur Prototype
- Implementasi saat ini berjalan di frontend (`React + Vite + LocalStorage`) menggunakan simulasi role dan kata sandi ter-hash lokal untuk pengujian alur dan tampilan.
- Keamanan operasional *production* tetap membutuhkan backend, database, password hashing server-side, dan validasi otorisasi di server.
- Data kandidat awal tetap diberi label **DATA SIMULASI** sampai diverifikasi lapangan.
