# PRD: Ekstensi Chrome PiP YouTube dengan Subtitle

Draf · 30 Desember 2026

## Latar belakang dan tujuan

PiP video bawaan tidak membawa tampilan caption YouTube secara utuh. Ekstensi ini memunculkan video YouTube di jendela mengambang beserta subtitlenya, sehingga video tetap bisa diikuti sambil bekerja di tab lain. Ekstensi ditujukan untuk pemakaian pribadi.

Berhasil jika:

- Pindah tab saat video diputar memunculkan jendela PiP tanpa klik tambahan (setelah izin diberikan).
- Subtitle di PiP sama dengan yang tampil di player YouTube dan tidak tertinggal secara kasatmata.
- Menutup PiP mengembalikan video ke halaman tanpa perlu muat ulang.

## Ruang lingkup versi pertama

**Termasuk:** halaman tonton youtube.com, PiP otomatis saat pindah tab, tombol PiP di player sebagai cadangan, subtitle tampil apa adanya, popup sederhana.

**Tidak termasuk:** pengaturan ukuran, warna, atau posisi subtitle; subtitle ganda; transkripsi atau terjemahan buatan sendiri; kontrol tambahan di PiP (seek, volume); Shorts dan video sematan; browser selain Chrome desktop; publikasi ke Chrome Web Store; akun dan backend.

## Kebutuhan fungsional

| ID | Kebutuhan | Kriteria diterima |
| --- | --- | --- |
| F1 | PiP otomatis | Video sedang diputar dan bersuara, pengguna pindah tab, jendela PiP muncul |
| F2 | Tombol PiP di player | Klik tombol membuka PiP; klik lagi menutupnya |
| F3 | Subtitle | Jika CC aktif, teksnya tampil di bagian bawah video pada PiP, termasuk caption otomatis dan terjemahan otomatis yang dipilih di YouTube |
| F4 | Tanpa subtitle | Jika CC mati atau video tidak punya caption, PiP tetap jalan tanpa teks |
| F5 | Kembali ke tab | Saat PiP ditutup, video kembali ke player dengan posisi putar yang sama |
| F6 | Ganti video | Saat video berganti (autoplay atau playlist), PiP mengikuti dan subtitle lama dibersihkan |
| F7 | Popup | Menampilkan status dan sakelar aktif/nonaktif PiP otomatis (usulan) |

## Alur pengguna

1. Buka video YouTube dan nyalakan CC bila ingin subtitle.
2. Putar video, lalu pindah tab.
3. Saat pertama kali, izinkan PiP otomatis jika Chrome memintanya.
4. Tutup jendela PiP atau kembali ke tab untuk menonton di halaman.

## Rancangan teknis

**Stack:** React, TypeScript (usulan), Tailwind CSS v4, shadcn/ui, Vite dengan @crxjs/vite-plugin (HMR), Manifest V3.

| Bagian | Tugas |
| --- | --- |
| Content script di konteks halaman (MAIN world) | Mendaftarkan aksi `enterpictureinpicture` pada Media Session, membuka Document Picture-in-Picture, memindahkan video, menyalin teks caption |
| Content script terisolasi | Menyisipkan tombol di player, meneruskan pengaturan ke script halaman |
| Popup (React + shadcn/ui) | Status dan sakelar PiP otomatis, disimpan di `chrome.storage.local` |

Subtitle diambil dengan memantau elemen caption di player memakai `MutationObserver`, lalu teksnya disalin ke jendela PiP. Mengunduh file `timedtext` tidak dipakai karena YouTube dapat mengembalikan respons kosong tanpa token khusus.

Izin yang diminta hanya `storage` dan akses ke `youtube.com`. Tidak ada data yang dikirim keluar browser.

## Kebutuhan nonfungsional

- Chrome desktop versi 134 ke atas.
- Pemutaran tidak tersendat saat video dipindahkan ke PiP.
- Selektor halaman YouTube dikumpulkan di satu berkas agar mudah diperbaiki.
- HMR berjalan untuk popup dan content script terisolasi selama pengembangan.

## Risiko dan hal yang harus diuji dulu

| Risiko | Penanganan |
| --- | --- |
| PiP otomatis tidak terpicu karena syarat atau izin Chrome | Uji paling awal; tombol di player sebagai cadangan |
| Caption berhenti diperbarui saat tab di latar belakang | Uji paling awal; cari sumber waktu caption lain bila gagal |
| HMR atau build CRXJS tidak mendukung penuh script MAIN world | Buat prototipe kecil; muat ulang manual bila perlu |
| YouTube mengubah struktur halaman | Selektor terpusat dan PiP tetap jalan tanpa subtitle |

## Tahapan

1. **Prototipe:** buktikan PiP otomatis dan penyalinan caption di tab latar belakang.
2. **Inti:** tombol player, pemulihan video, pergantian video.
3. **Rapikan:** popup dan pengujian manual terhadap F1–F7.

## Perlu dikonfirmasi

- Apakah sakelar PiP otomatis di popup diperlukan?
- Apakah tombol play/pause di dalam jendela PiP perlu masuk versi pertama?
