# Koreksi LJK AI — Frontend

Sistem Koreksi LJK berbasis web: pilihan ganda dibaca OMR dan diperiksa otomatis; isian singkat dan uraian dinilai manual oleh guru (menu Skor Manual). Frontend statis (HTML/CSS/JS vanilla) untuk GitHub Pages; backend berupa Google Apps Script (JSON API).

- Kosongkan `GAS_URL` di `js/config.js` → **mode demo** (data contoh di peramban, OCR/AI simulasi).
- Isi `GAS_URL` dan `GOOGLE_CLIENT_ID` → terhubung ke backend sungguhan.
- Lihat `PANDUAN-INSTALASI.md`.

## Pengolahan Nilai & Leger (v3.1–3.3)
Menu **Pengolahan Nilai** (komponen nilai terintegrasi LJK, impor/edit manual, katrol aman) dan **Leger Nilai** (rekap semua mapel per kelas, cetak A4 lanskap + Excel). Backend: `Kode.gs` + `Pengolahan.gs`. Lihat `PANDUAN-INSTALASI.md`.

## v3.4 — Input nilai ala Excel
- **Skor Manual**: tabel siswa (baris) × nomor soal (kolom ke samping). Enter/↓ turun, Tab/→ ke samping, panah bergerak antarsel, tempel blok dari Excel (Ctrl+V), tombol "✓ kosong / 0 kosong" per kolom, kolom Jumlah per siswa, Ctrl+S menyimpan. Potongan gambar jawaban + kunci acuan tampil di panel samping saat sel dipilih.
- **Pengolahan Nilai → Input/Edit nilai**: navigasi panah, Enter, dan tempel dari Excel; kolom nama & judul menempel saat digeser.

## v3.5 — OMR lebih akurat
- Jalur cadangan **kisi templat** di `js/omr.js`: bila bulatan tidak bisa disusun dari gambar (foto buram/resolusi rendah, cincin putus, jumlah kolom tidak sesuai), posisi bulatan diambil dari templat lembar yang diluruskan 4 kotak sudut, dicocokkan ke garis tepi bulatan (±2,5 mm global, ±0,9 mm lokal), lalu kehitamannya diukur. Keputusan jawaban memakai logika yang sama dengan jalur utama.
- Uji sintetis (5/15/30/40/50 soal, miring/buram/noise): sebelumnya gagal pada foto resolusi rendah dan lembar 5 soal; sekarang 100% benar.

## v3.6 — OMR membaca scan nyata
- Penyebab gagal pada scan LJK asli: bulatan di kertas berukuran sedikit lebih kecil dari templat dan bergaris tipis abu-abu dengan huruf di dalamnya, sehingga deteksi komponen gelap justru menangkap huruf (±3,4 mm), bukan bulatan.
- Perbaikan `js/omr.js`: detektor **cincin** (mencocokkan lingkaran pada tiap titik, beberapa jari-jari 1,8–2,7 mm) dijalankan lebih dulu; deteksi komponen gelap dan kisi templat tetap sebagai cadangan.

## v3.7 — Lembar Rapor (format "Aplikasi Nilai Rapor")
- Pengolahan Nilai kini punya tab **Lembar rapor** yang meniru sheet PKN / B. Sunda: Nilai 1–n sumatif harian + rata-rata, asesmen sumatif + rata-rata, ASTS, ASAS, Nilai Akhir (Rapor), Nilai Akhir Konversi, rekap absen S/I/A → nilai kehadiran, sikap (A–E), keaktifan (1–4), Nilai Akhir Rapor berbobot, dan peringkat.
- Setiap komponen dipetakan ke kolom (LM/ASM/ASTS/ASAS) lewat pilihan "Kolom pada Lembar Rapor"; bila belum dipilih, ditebak dari nama (UTS/ASTS, UAS/ASAS).
- Panel **INPUT DATA**: nilai harapan (rendah/tinggi), persentase (rapor/kehadiran/sikap/keaktifan; bawaan 100/0/0/0), bobot kelompok, dan opsi "jaga nilai tidak turun".
- Sel nilai dapat diketik langsung seperti Excel (panah/Enter, tempel dari Excel) lalu disimpan sekaligus. Ekspor Excel & cetak PDF mengikuti format lembar rapor. Leger memakai hasil lembar rapor bila mapel sudah diatur.
- Backend: sheet baru `RaporNilai` (otomatis), rute `rapor.atur.simpan` dan `rapor.siswa.simpan`. Deploy ulang GAS setelah mengganti `Kode.gs` dan `Pengolahan.gs`.

## v3.8 — Turbo (login & respons lebih cepat)
- Login: data bootstrap dikirim bersama respons `auth.masuk` (1 putaran jaringan lebih sedikit); catatan "terakhir masuk" tidak lagi memakai kunci global dan tidak membuat cache semua pengguna usang (maks. 1× per 30 menit).
- Pustaka Google Sign-In dimuat & token client dibuat saat halaman login tampil, jadi klik "Masuk" langsung membuka jendela Google; `preconnect` ke Google & Apps Script.
- Backend: memo per-eksekusi untuk `bacaCache` (sheet yang sama tidak di-parse berulang), chunk cache 45 KB, TTL cache 15 menit, `warmup()` + `pasangPemicuWarmup()` (pemicu 5 menit) mencegah cold start.
- Segarkan latar belakang saat buka aplikasi tidak lagi menggambar ulang halaman bila data tidak berubah.
- Pasang: jalankan `pasangPemicuWarmup()` sekali di editor Apps Script, lalu Deploy → Manage deployments → Edit → New version (URL /exec tetap).

## v3.9 — Turbo Skor Manual & foto jawaban
- Foto LJK di-cache di server 6 jam (dan dihangatkan saat unggah): buka ulang / buka foto siswa yang sama tidak menyentuh Google Drive lagi; pemeriksaan folder Drive dilewati untuk file dari database.
- Frontend: foto tidak diunduh ganda (dedupe), 3 foto siswa berikutnya diunduh di latar belakang (maks. 2 sekaligus), memori dibatasi 36 foto.
- Simpan skor: sheet Jawaban/LJK/SoalUjian dibaca dari cache (divalidasi jumlah baris), tidak lagi membaca ulang SoalUjian untuk setiap LJK; penulisan ke Sheets hanya blok baris yang berubah (bukan seluruh sheet).
- Segarkan ringkasan dashboard setelah simpan ditunda & digabung (2,5 dtk) agar tidak berebut dengan permintaan berikutnya.
