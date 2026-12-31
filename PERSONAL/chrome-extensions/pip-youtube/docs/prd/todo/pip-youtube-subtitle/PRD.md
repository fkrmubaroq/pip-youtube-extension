# Ekstensi Chrome PiP YouTube dengan Subtitle

> Perubahan (30 Des 2026): menambah **F8 — Kontrol jendela PiP** (tombol play/pause, lompat −1 detik / +1 detik, dan timeline track yang bisa diklik/digeser untuk seek). Keputusan sebelumnya "tanpa kontrol di jendela PiP" diganti; kontrol volume dan kecepatan tetap di luar lingkup.
>
> Perubahan (31 Des 2026): tombol lompat ±1 detik diubah menjadi ±3 detik (termasuk panah keyboard timeline).

## Context

Ekstensi Chrome pribadi yang memunculkan video YouTube di jendela Picture-in-Picture (Document PiP) lengkap dengan caption yang sedang aktif di player. Proyek mandiri di folder `pip-youtube`, dibangun dengan Manifest V3, React, TypeScript, Tailwind CSS v4, shadcn/ui, Vite, dan `@crxjs/vite-plugin`.

Bahan awal: draf `PRD Ekstensi Chrome PiP YouTube dengan Subtitle.md` di root folder proyek. Dokumen ini adalah versi final hasil grill; checklist implementasinya ada di [ISSUES.md](./ISSUES.md).

## Problem / Motivation

PiP video bawaan Chrome hanya menampilkan gambarnya; tampilan caption YouTube tidak ikut terbawa. Penonton yang memindahkan video ke jendela mengambang sambil bekerja di tab lain kehilangan subtitle. Ekstensi ini menutup celah tersebut untuk pemakaian pribadi.

## Scope

**Termasuk:**

- Halaman tonton `youtube.com` (desktop).
- **F1 — PiP otomatis**: saat video sedang diputar dan bersuara, tab YouTube tersembunyi (pindah tab, minimize jendela Chrome, atau jendela Chrome tertimpa jendela lain), jendela PiP muncul tanpa klik tambahan. Aktif secara default setelah izin Chrome diberikan.
- **F2 — Tombol PiP di player**: tombol disisipkan di awal kontrol kanan player YouTube; klik membuka PiP, klik lagi menutupnya.
- **F3 — Subtitle**: jika CC aktif, teksnya tampil di bagian bawah video pada jendela PiP, termasuk caption otomatis dan terjemahan otomatis yang dipilih di YouTube.
- **F4 — Tanpa subtitle**: jika CC mati atau video tidak punya caption, PiP tetap berjalan tanpa teks.
- **F5 — Kembali ke tab**: menutup jendela PiP mengembalikan video ke player dengan posisi putar yang sama, tanpa muat ulang.
- **F6 — Ganti video**: saat video berganti (autoplay atau playlist), PiP mengikuti dan subtitle lama dibersihkan.
- **F7 — Popup**: menampilkan sakelar PiP otomatis (tersimpan di `chrome.storage.local`), apakah tab aktif adalah halaman tonton YouTube, dan apakah jendela PiP sedang terbuka.
- **F8 — Kontrol jendela PiP**: penampil waktu `(waktu saat ini) / (durasi)` dengan format `menit:detik` (mis. `15:45 / 20:20`, ditambah jam bila ≥ 1 jam) di pojok kiri bar kontrol; tombol play/pause, mundur 3 detik (−3s), maju 3 detik (+3s); dan timeline track di bagian bawah jendela. Timeline menampilkan progres putar, bisa diklik/digeser (scrub) untuk seek, dan mendukung keyboard (panah ±3 detik, Home, End); dinonaktifkan saat durasi tidak tersedia (live, waktu ditampilkan sebagai `--:--`). Play/pause mengikuti status video; tombol lompat menggeser posisi putar 3 detik tanpa melewati batas 0 atau durasi. Kontrol tombol tampil saat pointer bergerak atau fokus keyboard, tersembunyi otomatis saat video diputar, tetap terlihat saat video dijeda, dan ikut terpasang ke video baru saat ganti video (F6).

**Arsitektur:**

| Bagian | Tugas |
| --- | --- |
| Content script konteks halaman (MAIN world) | Mendaftarkan aksi `enterpictureinpicture` pada Media Session, membuka Document PiP, memindahkan video, menyalin teks caption, merender overlay subtitle dan kontrol play/pause ±3 detik |
| Content script terisolasi | Menyisipkan tombol di player, meneruskan pengaturan popup ke script halaman |
| Popup (React + shadcn/ui) | Status lengkap dan sakelar PiP otomatis |

## Design decisions

- **Document PiP, bukan PiP video bawaan** — supaya subtitle bisa digambar sebagai lapisan teks di bawah video dan elemen video yang sama dapat dikembalikan ke halaman.
- **Sumber subtitle dari DOM player** — teks caption disalin dengan `MutationObserver` dari elemen caption player. Mengunduh file `timedtext` tidak dipakai karena YouTube dapat mengembalikan respons kosong tanpa token khusus.
- **Pemicu otomatis = tab tersembunyi** — mencakup pindah tab, minimize jendela Chrome, dan jendela Chrome tertimpa jendela lain, mengikuti perilaku visibilitas halaman Chrome. Hanya berlaku untuk video yang sedang diputar dan bersuara.
- **Sakelar popup hanya mengatur PiP otomatis** — saat sakelar dimatikan, tombol PiP manual di player (F2) tetap berfungsi sebagai cadangan.
- **Popup menampilkan status lengkap** — sakelar, status tab aktif (halaman tonton YouTube atau bukan), dan status jendela PiP terbuka/tertutup.
- **Kontrol minimal di jendela PiP** — penampil waktu saat ini / durasi di pojok kiri bar, play/pause, lompat ±3 detik, dan timeline track untuk progres + seek; tidak ada kontrol volume atau kecepatan. Semua kontrol dibungkus satu wrapper bar di tepi bawah dengan latar gelap transparan (`rgba(0, 0, 0, 0.6)`). Bar tampil saat pointer bergerak atau fokus keyboard, tersembunyi otomatis saat video diputar, dan tetap terlihat saat video dijeda. Overlay subtitle ditempatkan di atas bar kontrol agar tidak tertutup. Saat video live/tanpa durasi, timeline dinonaktifkan.
- **Izin minimal** — hanya `storage` dan host `youtube.com`; tidak ada data yang dikirim keluar browser.
- **Selektor YouTube terpusat** — semua selektor halaman disimpan di satu berkas agar mudah diperbaiki saat struktur halaman YouTube berubah.
- **PiP tetap jalan tanpa subtitle** — kegagalan menyalin caption tidak boleh menghentikan pemutaran di jendela PiP.

## Out of scope

- Pengaturan ukuran, warna, atau posisi subtitle.
- Subtitle ganda.
- Transkripsi atau terjemahan buatan sendiri.
- Kontrol tambahan lain di jendela PiP (volume, kecepatan, daftar putar).
- Shorts dan video sematan (embed).
- Browser selain Chrome desktop.
- Publikasi ke Chrome Web Store.
- Akun dan backend.

## Kebutuhan nonfungsional

- Chrome desktop versi 134 ke atas.
- Pemutaran tidak tersendat saat video dipindahkan ke PiP.
- HMR berjalan untuk popup dan content script terisolasi selama pengembangan.

## Risiko dan hal yang harus diuji dulu

| Risiko | Penanganan |
| --- | --- |
| PiP otomatis tidak terpicu karena syarat atau izin Chrome | Uji paling awal; tombol di player sebagai cadangan |
| Caption berhenti diperbarui saat tab di latar belakang | Uji paling awal; cari sumber waktu caption lain bila gagal |
| HMR atau build CRXJS tidak mendukung penuh script MAIN world | Buat prototipe kecil; muat ulang manual bila perlu |
| YouTube mengubah struktur halaman | Selektor terpusat dan PiP tetap jalan tanpa subtitle |

## Success criteria

- Pindah tab (atau minimize / tertimpa jendela lain) saat video diputar dan bersuara memunculkan jendela PiP tanpa klik tambahan setelah izin diberikan.
- Subtitle di PiP sama dengan yang tampil di player YouTube dan tidak tertinggal secara kasatmata, termasuk caption otomatis dan terjemahan otomatis.
- Menutup PiP mengembalikan video ke halaman dengan posisi putar yang sama tanpa perlu muat ulang.
- Tombol play/pause, ±3 detik, dan timeline seek di jendela PiP berfungsi, tetap mengikuti video baru saat ganti video, dan tidak menutupi subtitle.
- Seluruh F1–F8 lulus pengujian manual di Chrome desktop 134+.

## Tahapan

1. **Prototipe** — buktikan PiP otomatis dan penyalinan caption di tab latar belakang.
2. **Inti** — tombol player, pemulihan video, pergantian video.
3. **Rapikan** — popup dan pengujian manual terhadap F1–F7.
