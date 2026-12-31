# PiP YouTube dengan Subtitle

Ekstensi Chrome pribadi yang memunculkan video YouTube di jendela Picture-in-Picture (Document PiP) lengkap dengan caption yang sedang aktif di player. Video tetap bisa diikuti sambil bekerja di tab lain.

## Fitur

- **PiP otomatis** — saat video diputar dan bersuara, jendela PiP muncul ketika tab YouTube tersembunyi (pindah tab, minimize Chrome, atau tertimpa jendela lain). Aktif secara default setelah izin Chrome diberikan.
- **Tombol PiP di player** — tombol tambahan di kontrol kanan player YouTube untuk membuka/menutup PiP secara manual; tetap berfungsi walaupun PiP otomatis dimatikan.
- **Subtitle ikut pindah** — caption yang tampil di player (termasuk caption otomatis dan terjemahan otomatis) disalin ke bagian bawah video di jendela PiP. CC mati atau video tanpa caption tetap jalan tanpa teks.
- **Kembali mulus** — menutup jendela PiP atau kembali ke tab YouTube mengembalikan video ke player dengan posisi putar yang sama, tanpa muat ulang.
- **Ganti video** — saat video berganti lewat autoplay atau playlist, PiP mengikuti dan subtitle lama dibersihkan.
- **Kontrol di jendela PiP** — satu bar kontrol berlatar gelap transparan berisi penampil waktu `15:45 / 20:20` (waktu saat ini / durasi) di pojok kiri, timeline track (progres + klik/geser untuk seek; keyboard: panah ±3 detik, Home, End), serta tombol play/pause, mundur 3 detik (−3s), dan maju 3 detik (+3s). Bar muncul saat kursor bergerak atau fokus keyboard, tersembunyi otomatis saat video diputar, dan tetap terlihat saat video dijeda; timeline dinonaktifkan untuk video live.
- **Popup** — menampilkan sakelar PiP otomatis, status apakah tab aktif halaman tonton YouTube, dan status apakah jendela PiP sedang terbuka.

## Kebutuhan

- Chrome desktop versi **134 ke atas**.
- Node.js dan `pnpm`.

## Stack

React 19, TypeScript, Tailwind CSS v4, komponen shadcn/ui (Radix UI), Vite 8, `@crxjs/vite-plugin`, Manifest V3.

## Menjalankan

```bash
pnpm install
```

### Pengembangan (HMR)

```bash
pnpm dev
```

Vite akan menulis hasil dev ke `dist/` dan CRXJS menangani HMR untuk popup dan content script terisolasi. Muat `dist/` sebagai unpacked extension di `chrome://extensions` (aktifkan **Developer mode** → **Load unpacked** → pilih folder `dist`). Script MAIN world belum mendapat HMR dari CRXJS, jadi muat ulang ekstensi/tab bila mengubah `src/content/main-world/`.

### Build produksi

```bash
pnpm build
```

Menjalankan `tsc --noEmit` lalu build Vite ke `dist/`. Muat folder `dist/` lewat **Load unpacked** di `chrome://extensions`.

### Cek lain

```bash
pnpm test        # unit test (Vitest + jsdom)
pnpm typecheck   # tsc --noEmit
```

## Cara pakai

1. Buka halaman tonton YouTube (`https://www.youtube.com/watch?v=...`) dan nyalakan CC bila ingin subtitle.
2. Putar video.
3. Pindah tab (atau minimize / tertimpa jendela lain). Saat pertama kali, izinkan PiP otomatis bila Chrome meminta.
4. Di jendela PiP, gerakkan kursor untuk memunculkan tombol play/pause dan lompat −3s/+3s; geser timeline di tepi bawah untuk seek.
5. Tutup jendela PiP atau kembali ke tab YouTube untuk menonton di halaman.

Kontrol di popup: sakelar **PiP otomatis** hanya mengatur pemicu otomatis; tombol PiP di player tetap berfungsi saat sakelar dimatikan.

## Izin & privasi

- Izin: hanya `storage` dan host `https://www.youtube.com/*`.
- Pengaturan disimpan di `chrome.storage.local` (`autoPipEnabled`, default `true`).
- Tidak ada data yang dikirim keluar browser; tanpa akun dan tanpa backend.

## Struktur proyek

```text
src/
├── shared/
│   ├── messages.ts          # protokol pesan popup ↔ isolated ↔ MAIN world
│   └── settings.ts          # baca/tulis pengaturan di chrome.storage.local
├── content/
│   ├── selectors.ts         # semua selektor YouTube & helper halaman tonton (terpusat)
│   ├── main-world/
│   │   ├── index.ts         # Media Session enterpictureinpicture, navigasi, status
│   │   ├── pip.ts           # buka/tutup Document PiP, pindah & pulihkan video, ganti video
│   │   ├── captions.ts      # penyalinan caption via MutationObserver + overlay PiP
│   │   └── controls.ts      # tombol play/pause, lompat ±3 detik, dan timeline seek di jendela PiP
│   └── isolated/
│       ├── index.ts         # jembatan pengaturan/status + jawab popup
│       ├── player-button.ts # tombol PiP di kontrol player
│       └── player-button.css
└── popup/                   # React + shadcn/ui + Tailwind v4
manifest.config.ts           # manifest MV3 (CRXJS)
docs/prd/todo/pip-youtube-subtitle/
├── PRD.md                   # ruang lingkup, keputusan desain, kriteria sukses
└── ISSUES.md                # checklist implementasi
```

## Catatan

- Selektor halaman YouTube dikumpulkan di `src/content/selectors.ts` agar mudah diperbaiki saat struktur halaman YouTube berubah.
- Kegagalan menyalin caption tidak menghentikan PiP; PiP tetap berjalan tanpa subtitle.
- Jika YouTube mengubah DOM-nya, cukup sesuaikan selektor di `selectors.ts`.
