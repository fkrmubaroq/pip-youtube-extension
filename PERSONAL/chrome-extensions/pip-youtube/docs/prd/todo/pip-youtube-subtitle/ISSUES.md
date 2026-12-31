# ISSUES — Ekstensi Chrome PiP YouTube dengan Subtitle

Checklist implementasi untuk [PRD.md](./PRD.md). Urutan mengikuti tahapan di PRD: prototipe → inti → rapikan. Setiap item selesai hanya jika kriteria diterimanya terpenuhi.

## Tahap 1 — Prototipe

- [x] **Scaffold ekstensi Manifest V3** (`package.json`, `vite.config.ts`, `manifest.config.ts`, `tsconfig.json`, entry popup & content script placeholder)
  - `pnpm build` menghasilkan `dist/` yang bisa di-load unpacked di Chrome desktop 134+ tanpa error.
  - Manifest mendeklarasikan izin `storage`, host `https://www.youtube.com/*`, content script terisolasi, content script MAIN world, dan action popup.
  - HMR berjalan untuk popup dan content script terisolasi saat `pnpm dev`.

- [x] **Modul selektor YouTube terpusat** (`src/content/selectors.ts` + helper deteksi halaman tonton)
  - Semua selektor yang dipakai script lain (elemen video, elemen caption, kontrol player) didefinisikan di berkas ini.
  - Helper deteksi halaman tonton membedakan URL `/watch` dari halaman YouTube lain.

- [x] **MAIN world: PiP otomatis lewat Media Session** (`src/content/main-world/pip.ts`, `src/content/main-world/index.ts`) — implementasi selesai; observasi prototipe di Chrome dicatat saat /qa
  - Handler `enterpictureinpicture` terdaftar di `navigator.mediaSession`; handler membuka Document PiP dan memindahkan elemen `<video>` ke dalamnya tanpa menghentikan pemutaran.
  - Pemicu hanya saat video sedang diputar dan bersuara; tab tersembunyi (pindah tab, minimize, tertimpa jendela lain) memunculkan PiP.
  - Hasil prototipe dicatat: apakah PiP otomatis benar-benar terpicu di Chrome 134+ setelah izin diberikan; bila tidak, temuan menjadi dasar penanganan di risiko PRD.

- [x] **MAIN world: penyalinan caption ke jendela PiP** (`src/content/main-world/captions.ts`, stylesheet jendela PiP) — implementasi selesai; observasi prototipe di Chrome dicatat saat /qa
  - Teks caption aktif disalin dengan `MutationObserver` dan tampil di bagian bawah video PiP; caption otomatis dan terjemahan otomatis yang dipilih di YouTube ikut tersalin.
  - Saat CC mati atau video tanpa caption, jendela PiP tetap berjalan tanpa teks.
  - Hasil prototipe dicatat: caption tetap diperbarui saat tab di latar belakang; bila berhenti, temuan dan alternatif sumber waktu caption dicatat sebelum lanjut.

- [ ] **Checkpoint prototipe** — kedua risiko utama terbukti atau punya keputusan penanganan: PiP otomatis terpicu di tab tersembunyi dan caption ikut diperbarui di tab latar belakang.

## Tahap 2 — Inti

- [x] **Pemulihan video saat PiP ditutup (F5)** (`src/content/main-world/pip.ts` + helper restore)
  - Menutup jendela PiP (tombol close maupun kembali ke tab) memindahkan `<video>` kembali ke player asal dengan posisi putar yang sama.
  - Halaman tidak perlu dimuat ulang dan kontrol player kembali sinkron.

- [x] **Tombol PiP di player (F2)** (`src/content/isolated/player-button.ts`, `src/content/isolated/index.ts`, stylesheet)
  - Tombol tersisip di awal kontrol kanan player halaman tonton; klik membuka PiP, klik lagi menutupnya.
  - Status tombol mencerminkan PiP terbuka/tertutup dan tombol tetap ada setelah navigasi SPA YouTube.

- [x] **Jembatan pengaturan & status** (`src/shared/messages.ts`, `src/shared/settings.ts`, wiring di content script terisolasi dan MAIN world)
  - Pengaturan PiP otomatis disimpan di `chrome.storage.local` dengan default aktif; perubahan sakelar berlaku tanpa reload.
  - Saat sakelar mati, pemicu otomatis berhenti tetapi tombol PiP manual (F2) tetap berfungsi.
  - Status halaman tonton dan status jendela PiP terbuka dapat dibaca popup.

- [x] **Ganti video saat PiP aktif (F6)** (`src/content/main-world/pip.ts` + deteksi pergantian video)
  - Saat video berganti lewat autoplay atau playlist, jendela PiP mengikuti video baru dan pemutaran berlanjut.
  - Teks subtitle lama dibersihkan dan tidak tertinggal di jendela PiP.

- [ ] **Checkpoint inti** — F2, F5, dan F6 lulus uji manual; pemutaran tidak tersendat saat video dipindahkan ke PiP.

## Tahap 3 — Rapikan

- [x] **Popup React + shadcn/ui (F7)** (`src/popup/` — entry, `App.tsx`, komponen, CSS Tailwind v4)
  - Popup menampilkan sakelar PiP otomatis (persist di `chrome.storage.local`), status apakah tab aktif halaman tonton YouTube, dan status apakah jendela PiP sedang terbuka.
  - Sakelar tersimpan setelah popup ditutup dan dibuka ulang; HMR popup berjalan saat pengembangan.

- [x] **Kontrol jendela PiP (F8)** (`src/content/main-world/controls.ts`, `src/content/main-world/pip.ts`, `src/content/main-world/controls.test.ts`)
  - Jendela PiP menampilkan tombol play/pause, −3 detik, dan +3 detik; play/pause sinkron dengan status video; tombol lompat menggeser `currentTime` 3 detik dan dijepit di 0 dan durasi.
  - Penampil waktu di pojok kiri bar menampilkan `(waktu saat ini) / (durasi)` dengan format `menit:detik` (mis. `15:45 / 20:20`, atau dengan jam bila ≥ 1 jam) dan `--:--` saat durasi belum tersedia (live), ikut diperbarui saat `timeupdate` dan seek.
  - Timeline track menampilkan progres putar dan bisa diklik/digeser untuk seek (keyboard: panah ±3 detik, Home, End); dinonaktifkan saat durasi tidak tersedia (live); timeline dan tombol dibungkus satu wrapper bar berlatar gelap transparan.
  - Kontrol tombol tampil saat pointer bergerak atau fokus keyboard, tersembunyi otomatis saat video diputar, tetap terlihat saat video dijeda; ikut terpasang ke video baru saat ganti video (F6) dan overlay subtitle tidak tertutup.

- [x] **Manifest final & build produksi**
  - Manifest final hanya meminta izin `storage` dan host `youtube.com`; tidak ada permission lain.
  - `pnpm build` sukses tanpa error TypeScript dan `dist/` siap di-load unpacked.

- [ ] **Uji manual F1–F8 di Chrome desktop 134+** (catat hasil lulus/gagal per kasus)
  - F1 diuji untuk tiga pemicu (pindah tab, minimize, tertimpa jendela lain), syarat video diputar + bersuara, dan kondisi default aktif setelah izin diberikan.
  - F2, F5, F6 (autoplay dan playlist) lulus; F3 diuji untuk CC manual, caption otomatis, dan terjemahan otomatis; F4 lulus untuk CC mati dan video tanpa caption; F7 menampilkan ketiga status dengan benar.
  - F8 diuji: play/pause, −3s, +3s (termasuk batas awal/akhir video), penampil waktu kiri menampilkan `(waktu saat ini) / (durasi)` dengan format `menit:detik` dan `--:--` untuk live, timeline menampilkan progres dan bisa diklik/digeser untuk seek (keyboard panah/Home/End, live dinonaktifkan), kontrol tersembunyi saat diputar dan muncul saat pointer/fokus, serta tetap berfungsi setelah ganti video.

- [ ] **Checkpoint akhir / definisi selesai** — seluruh F1–F8 lulus, build produksi sukses, dan tidak ada data yang dikirim keluar browser.
