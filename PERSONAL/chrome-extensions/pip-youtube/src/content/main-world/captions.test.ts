import { afterEach, describe, expect, it } from 'vitest'
import { CaptionSync, readCaptionLines } from './captions'

function flushMutations(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function setupCaptionDom(): HTMLElement {
  document.body.innerHTML = `
    <div class="ytp-caption-window-container">
      <div class="caption-window">
        <span class="ytp-caption-segment">Halo semua</span>
        <span class="ytp-caption-segment">apa kabar</span>
      </div>
    </div>`
  return document.querySelector('.ytp-caption-window-container') as HTMLElement
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('readCaptionLines', () => {
  it('menggabungkan segmen caption aktif menjadi satu baris', () => {
    setupCaptionDom()
    expect(readCaptionLines(document)).toEqual(['Halo semua apa kabar'])
  })

  it('mengembalikan daftar kosong saat tidak ada caption', () => {
    document.body.innerHTML = '<div class="ytp-caption-window-container"></div>'
    expect(readCaptionLines(document)).toEqual([])
    document.body.innerHTML = ''
    expect(readCaptionLines(document)).toEqual([])
  })

  it('melewati caption window yang disembunyikan', () => {
    document.body.innerHTML = `
      <div class="ytp-caption-window-container">
        <div class="caption-window" style="display: none">
          <span class="ytp-caption-segment">Teks lama</span>
        </div>
        <div class="caption-window">
          <span class="ytp-caption-segment">Teks baru</span>
        </div>
      </div>`
    expect(readCaptionLines(document)).toEqual(['Teks baru'])
  })

  it('memecah baris ganda di dalam caption', () => {
    document.body.innerHTML = `
      <div class="ytp-caption-window-container">
        <div class="caption-window">
          <span class="ytp-caption-segment">Baris satu<br>Baris dua</span>
        </div>
      </div>`
    expect(readCaptionLines(document)).toEqual(['Baris satu', 'Baris dua'])
  })
})

describe('CaptionSync', () => {
  it('menyalin caption ke overlay dan mengikuti perubahannya', async () => {
    const container = setupCaptionDom()
    const overlay = document.createElement('div')
    const sync = new CaptionSync(document, overlay)
    sync.start()

    expect(overlay.style.display).toBe('block')
    expect(overlay.textContent).toBe('Halo semua apa kabar')

    const captionWindow = container.querySelector('.caption-window') as HTMLElement
    captionWindow.innerHTML = '<span class="ytp-caption-segment">Halo dunia</span>'
    await flushMutations()
    expect(overlay.textContent).toBe('Halo dunia')

    sync.stop()
  })

  it('membersihkan overlay saat CC dimatikan', async () => {
    const container = setupCaptionDom()
    const overlay = document.createElement('div')
    const sync = new CaptionSync(document, overlay)
    sync.start()
    expect(overlay.textContent).toBe('Halo semua apa kabar')

    container.innerHTML = ''
    await flushMutations()
    expect(overlay.textContent).toBe('')
    expect(overlay.style.display).toBe('none')

    sync.stop()
  })

  it('tetap jalan tanpa caption dan saat caption muncul kemudian', async () => {
    document.body.innerHTML = `
      <div class="ytp-caption-window-container">
        <div class="caption-window"><span class="ytp-caption-segment"></span></div>
      </div>`
    const container = document.querySelector('.ytp-caption-window-container') as HTMLElement
    const overlay = document.createElement('div')
    const sync = new CaptionSync(document, overlay)
    sync.start()
    expect(overlay.style.display).toBe('none')

    container.innerHTML = `
      <div class="caption-window"><span class="ytp-caption-segment">Caption otomatis</span></div>`
    await flushMutations()
    expect(overlay.style.display).toBe('block')
    expect(overlay.textContent).toBe('Caption otomatis')

    sync.stop()
  })
})
