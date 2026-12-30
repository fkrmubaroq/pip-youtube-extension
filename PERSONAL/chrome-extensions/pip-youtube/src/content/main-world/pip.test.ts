import { afterEach, describe, expect, it } from 'vitest'
import { PipController } from './pip'

interface FakePipWindow {
  win: Window
  state: { closeCalls: number; closed: boolean }
  dispatchPageHide: () => void
}

function createFakePipWindow(): FakePipWindow {
  const doc = document.implementation.createHTMLDocument('PiP')
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>()
  const state = { closeCalls: 0, closed: false }

  function dispatch(type: string): void {
    for (const listener of [...(listeners.get(type) ?? [])]) {
      if (typeof listener === 'function') listener(new Event(type))
      else listener.handleEvent(new Event(type))
    }
  }

  const win = {
    document: doc,
    get closed() {
      return state.closed
    },
    addEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
      if (!listener) return
      const set = listeners.get(type) ?? new Set()
      set.add(listener)
      listeners.set(type, set)
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
      if (!listener) return
      listeners.get(type)?.delete(listener)
    },
    close() {
      state.closeCalls += 1
      state.closed = true
      dispatch('pagehide')
    },
  }

  return { win: win as unknown as Window, state, dispatchPageHide: () => dispatch('pagehide') }
}

function setupMainDom(): HTMLVideoElement {
  document.body.innerHTML = `
    <div id="movie_player" class="html5-video-player">
      <div class="html5-video-container">
        <video class="html5-main-video" style="left: 0px" src="https://example.com/a.mp4"></video>
      </div>
      <div class="ytp-caption-window-container">
        <div class="caption-window">
          <span class="ytp-caption-segment">Sub lama</span>
        </div>
      </div>
    </div>`
  return document.querySelector('video') as HTMLVideoElement
}

function createController(
  fake: FakePipWindow,
  onStatusChange?: (open: boolean) => void,
  watchPage: () => boolean = () => true,
): PipController {
  return new PipController({
    doc: document,
    win: window,
    isWatchPage: watchPage,
    requestWindow: async () => fake.win,
    onStatusChange,
  })
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('PipController', () => {
  it('membuka PiP, memindahkan video, dan menyalin caption ke jendela PiP', async () => {
    const fake = createFakePipWindow()
    const statuses: boolean[] = []
    const controller = createController(fake, (open) => statuses.push(open))
    const video = setupMainDom()

    const opened = await controller.enter()

    expect(opened).toBe(true)
    expect(controller.isOpen).toBe(true)
    expect(video.ownerDocument).toBe(fake.win.document)
    expect(fake.win.document.getElementById('pip-youtube-root')?.contains(video)).toBe(true)
    expect(fake.win.document.querySelector('.pip-caption-line')?.textContent).toBe('Sub lama')
    expect(fake.win.document.querySelectorAll('.pip-control-button')).toHaveLength(3)
    expect(statuses).toEqual([true])

    fake.dispatchPageHide()
  })

  it('mengembalikan video ke player dengan posisi dan style semula saat PiP ditutup', async () => {
    const fake = createFakePipWindow()
    const statuses: boolean[] = []
    const controller = createController(fake, (open) => statuses.push(open))
    const video = setupMainDom()
    const container = document.querySelector('.html5-video-container')

    await controller.enter()
    expect(container?.querySelector('video')).toBeNull()

    fake.dispatchPageHide()

    expect(controller.isOpen).toBe(false)
    expect(video.ownerDocument).toBe(document)
    expect(video.parentElement).toBe(container)
    expect(video.getAttribute('style')).toBe('left: 0px')
    expect(statuses).toEqual([true, false])
  })

  it('menutup PiP lewat exit() dan mengembalikan video tanpa menunggu event eksternal', async () => {
    const fake = createFakePipWindow()
    const controller = createController(fake)
    const video = setupMainDom()

    await controller.enter()
    controller.exit()

    expect(fake.state.closeCalls).toBe(1)
    expect(controller.isOpen).toBe(false)
    expect(video.parentElement?.classList.contains('html5-video-container')).toBe(true)
  })

  it('membersihkan subtitle saat sumber video berganti', async () => {
    const fake = createFakePipWindow()
    const controller = createController(fake)
    const video = setupMainDom()

    await controller.enter()
    expect(fake.win.document.querySelector('.pip-caption-line')?.textContent).toBe('Sub lama')

    video.setAttribute('src', 'https://example.com/b.mp4')
    controller.syncWithPage()

    const overlay = fake.win.document.querySelector('.pip-captions') as HTMLElement
    expect(overlay.style.display).toBe('none')
    expect(overlay.textContent).toBe('')

    fake.dispatchPageHide()
  })

  it('membersihkan subtitle saat elemen video di-empty', async () => {
    const fake = createFakePipWindow()
    const controller = createController(fake)
    const video = setupMainDom()

    await controller.enter()
    video.dispatchEvent(new Event('emptied'))

    const overlay = fake.win.document.querySelector('.pip-captions') as HTMLElement
    expect(overlay.style.display).toBe('none')
    expect(overlay.textContent).toBe('')

    fake.dispatchPageHide()
  })

  it('mengikuti elemen video baru saat video diganti (autoplay/playlist)', async () => {
    const fake = createFakePipWindow()
    const controller = createController(fake)
    const oldVideo = setupMainDom()
    const container = document.querySelector('.html5-video-container') as HTMLElement

    await controller.enter()

    const nextVideo = document.createElement('video')
    nextVideo.className = 'html5-main-video'
    nextVideo.setAttribute('style', 'left: 2px')
    container.replaceChildren(nextVideo)
    const captionSegment = document.querySelector('.ytp-caption-segment') as HTMLElement
    captionSegment.textContent = 'Sub baru'

    controller.syncWithPage()

    expect(oldVideo.parentElement).toBeNull()
    expect(nextVideo.ownerDocument).toBe(fake.win.document)
    expect(fake.win.document.getElementById('pip-youtube-root')?.contains(nextVideo)).toBe(true)
    expect(fake.win.document.querySelector('.pip-caption-line')?.textContent).toBe('Sub baru')
    expect(fake.win.document.querySelectorAll('.pip-controls')).toHaveLength(1)
    expect(fake.win.document.querySelectorAll('.pip-control-button')).toHaveLength(3)

    fake.dispatchPageHide()
    expect(nextVideo.parentElement).toBe(container)
    expect(nextVideo.getAttribute('style')).toBe('left: 2px')
    expect(fake.win.document.querySelector('.pip-controls')).toBeNull()
  })

  it('menutup PiP saat meninggalkan halaman tonton', async () => {
    const fake = createFakePipWindow()
    let onWatchPage = true
    const controller = createController(fake, undefined, () => onWatchPage)
    const video = setupMainDom()

    await controller.enter()
    onWatchPage = false
    controller.syncWithPage()

    expect(controller.isOpen).toBe(false)
    expect(video.parentElement?.classList.contains('html5-video-container')).toBe(true)
  })
})
