import { crx } from '@crxjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import manifest from './manifest.config.ts'

export default defineConfig(({ command }) => {
  // Build produksi memakai bundle IIFE mandiri untuk kedua content script supaya
  // path di manifest stabil (tanpa loader ber-hash). Dengan begitu refresh tab
  // tetap memuat kode terbaru walau ekstensi belum di-reload di chrome://extensions.
  // Mode dev tetap memakai loader CRXJS agar HMR untuk isolated script berjalan.
  const standaloneFiles =
    command === 'build'
      ? ['src/content/main-world/index.ts', 'src/content/isolated/index.ts']
      : ['src/content/main-world/index.ts']

  return {
    plugins: [
      react(),
      tailwindcss(),
      crx({
        manifest,
        contentScripts: {
          standaloneFiles,
        },
      }),
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
  }
})
