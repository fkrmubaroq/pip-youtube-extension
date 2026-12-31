import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountPipControls, seekVideoBy } from './controls'

function createVideoStub(
  options: { paused?: boolean; currentTime?: number; duration?: number } = {},
) {
  const state = {
    paused: options.paused ?? false,
    currentTime: options.currentTime ?? 5,
    duration: options.duration ?? 10,
  }
  const video = document.createElement('video')
  Object.defineProperty(video, 'paused', { get: () => state.paused, configurable: true })
  Object.defineProperty(video, 'duration', { get: () => state.duration, configurable: true })
  Object.defineProperty(video, 'currentTime', {
    get: () => state.currentTime,
    set: (value: number) => {
      state.currentTime = value
    },
    configurable: true,
  })
  const play = vi.fn(async () => {
    state.paused = false
    video.dispatchEvent(new Event('play'))
  })
  const pause = vi.fn(() => {
    state.paused = true
    video.dispatchEvent(new Event('pause'))
  })
  Object.defineProperty(video, 'play', { value: play, configurable: true, writable: true })
  Object.defineProperty(video, 'pause', { value: pause, configurable: true, writable: true })
  return {
    video,
    play,
    pause,
    setPaused: (paused: boolean) => {
      state.paused = paused
    },
    setTime: (time: number) => {
      state.currentTime = time
    },
  }
}

function createPipDoc(): Document {
  return document.implementation.createHTMLDocument('pip')
}

function findButton(doc: Document, label: string): HTMLButtonElement {
  const button = doc.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!button) throw new Error(`Tombol ${label} tidak ditemukan`)
  return button
}

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('seekVideoBy', () => {
  it('menggeser waktu 1 detik dan menjaga batas 0 serta durasi', () => {
    const { video } = createVideoStub({ currentTime: 5, duration: 10 })
    seekVideoBy(video, -1)
    expect(video.currentTime).toBe(4)
    seekVideoBy(video, 1)
    expect(video.currentTime).toBe(5)
    seekVideoBy(video, 1)
    expect(video.currentTime).toBe(6)

    video.currentTime = 0.4
    seekVideoBy(video, -1)
    expect(video.currentTime).toBe(0)

    video.currentTime = 9.6
    seekVideoBy(video, 1)
    expect(video.currentTime).toBe(10)
  })
})

describe('mountPipControls', () => {
  it('menampilkan tombol mundur 1 detik, play/pause, dan maju 1 detik', () => {
    const { video } = createVideoStub({ paused: false })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, video)

    const wrapper = handle.element.querySelector('.pip-control-wrapper') as HTMLElement
    expect(wrapper).not.toBeNull()
    expect(wrapper.querySelector('.pip-timeline')).not.toBeNull()
    expect(wrapper.querySelectorAll('.pip-control-button')).toHaveLength(3)
    expect(handle.element.querySelectorAll('.pip-control-button')).toHaveLength(3)
    expect(handle.element.querySelector('button[aria-label="Mundur 3 detik"]')?.textContent).toBe('−3s')
    expect(handle.element.querySelector('button[aria-label="Maju 3 detik"]')?.textContent).toBe('+3s')
    expect(handle.element.querySelector('button[aria-label="Jeda"]')).not.toBeNull()
    expect(handle.element.querySelector('button[aria-label="Jeda"] svg')).not.toBeNull()

    handle.destroy()
  })

  it('tombol play/pause memutar dan menjeda video serta memperbarui label', async () => {
    const { video, play, pause } = createVideoStub({ paused: true })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, video)
    pipDoc.body.appendChild(handle.element)

    expect(handle.element.querySelector('button[aria-label="Putar"]')).not.toBeNull()

    findButton(pipDoc, 'Putar').click()
    expect(play).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    expect(handle.element.querySelector('button[aria-label="Jeda"]')).not.toBeNull()

    findButton(pipDoc, 'Jeda').click()
    expect(pause).toHaveBeenCalledTimes(1)
    expect(handle.element.querySelector('button[aria-label="Putar"]')).not.toBeNull()

    handle.destroy()
  })

  it('tombol −3s dan +3s menggeser currentTime video', () => {
    const { video } = createVideoStub({ currentTime: 5, duration: 10 })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, video)
    pipDoc.body.appendChild(handle.element)

    findButton(pipDoc, 'Mundur 3 detik').click()
    expect(video.currentTime).toBe(2)

    findButton(pipDoc, 'Maju 3 detik').click()
    expect(video.currentTime).toBe(5)

    findButton(pipDoc, 'Maju 3 detik').click()
    expect(video.currentTime).toBe(8)

    handle.destroy()
  })

  it('menyembunyikan kontrol saat video diputar dan menampilkannya lagi saat pointer bergerak', () => {
    vi.useFakeTimers()
    const { video } = createVideoStub({ paused: false })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, video)

    expect(handle.element.dataset.visible).toBe('true')
    vi.advanceTimersByTime(2500)
    expect(handle.element.dataset.visible).toBe('false')

    pipDoc.dispatchEvent(new Event('pointermove'))
    expect(handle.element.dataset.visible).toBe('true')
    vi.advanceTimersByTime(2000)
    expect(handle.element.dataset.visible).toBe('true')
    vi.advanceTimersByTime(500)
    expect(handle.element.dataset.visible).toBe('false')

    handle.destroy()
  })

  it('tetap menampilkan kontrol saat video dijeda dan mengikuti event play/pause', async () => {
    vi.useFakeTimers()
    const { video, play, pause } = createVideoStub({ paused: true })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, video)

    vi.advanceTimersByTime(10000)
    expect(handle.element.dataset.visible).toBe('true')

    await play()
    vi.advanceTimersByTime(2500)
    expect(handle.element.dataset.visible).toBe('false')

    pause()
    expect(handle.element.dataset.visible).toBe('true')

    handle.destroy()
  })

  it('menampilkan progres timeline dan memperbarui saat timeupdate', () => {
    const stub = createVideoStub({ paused: false, currentTime: 5, duration: 10 })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, stub.video)
    const timeline = handle.element.querySelector('.pip-timeline') as HTMLElement
    const progress = handle.element.querySelector('.pip-timeline-progress') as HTMLElement
    const timeDisplay = handle.element.querySelector('.pip-time') as HTMLElement

    expect(timeline.getAttribute('role')).toBe('slider')
    expect(timeline.getAttribute('aria-valuemin')).toBe('0')
    expect(timeline.getAttribute('aria-valuemax')).toBe('10')
    expect(timeline.getAttribute('aria-valuenow')).toBe('5')
    expect(timeline.getAttribute('aria-valuetext')).toBe('0:05 / 0:10')
    expect(progress.style.width).toBe('50%')
    expect(timeDisplay.textContent).toBe('0:05 / 0:10')

    stub.setTime(8)
    stub.video.dispatchEvent(new Event('timeupdate'))
    expect(progress.style.width).toBe('80%')
    expect(timeline.getAttribute('aria-valuenow')).toBe('8')
    expect(timeDisplay.textContent).toBe('0:08 / 0:10')

    handle.destroy()
  })

  it('menampilkan waktu saat ini / durasi dengan format menit:detik di kiri', () => {
    const stub = createVideoStub({ paused: false, currentTime: 945, duration: 1220 })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, stub.video)
    const timeDisplay = handle.element.querySelector('.pip-time') as HTMLElement
    const timelineRow = handle.element.querySelector('.pip-timeline-row') as HTMLElement

    expect(timelineRow.firstElementChild).toBe(timeDisplay)
    expect(timeDisplay.textContent).toBe('15:45 / 20:20')

    handle.destroy()
  })

  it('menampilkan jam saat durasi satu jam atau lebih', () => {
    const stub = createVideoStub({ paused: false, currentTime: 3725, duration: 7500 })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, stub.video)
    const timeDisplay = handle.element.querySelector('.pip-time') as HTMLElement

    expect(timeDisplay.textContent).toBe('1:02:05 / 2:05:00')

    handle.destroy()
  })

  it('menonaktifkan timeline saat durasi tidak tersedia (live)', () => {
    const stub = createVideoStub({
      paused: false,
      currentTime: 5,
      duration: Number.POSITIVE_INFINITY,
    })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, stub.video)
    const timeline = handle.element.querySelector('.pip-timeline') as HTMLElement

    expect(timeline.dataset.disabled).toBe('true')
    expect(timeline.getAttribute('aria-disabled')).toBe('true')
    expect(handle.element.querySelector('.pip-timeline-progress')?.getAttribute('style')).toBe(
      'width: 0%;',
    )
    expect(handle.element.querySelector('.pip-time')?.textContent).toBe('0:05 / --:--')

    timeline.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(stub.video.currentTime).toBe(5)

    handle.destroy()
  })

  it('keyboard timeline menggeser posisi dengan panah, Home, dan End', () => {
    const stub = createVideoStub({ paused: true, currentTime: 5, duration: 10 })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, stub.video)
    const timeline = handle.element.querySelector('.pip-timeline') as HTMLElement
    const progress = handle.element.querySelector('.pip-timeline-progress') as HTMLElement

    timeline.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(stub.video.currentTime).toBe(8)
    expect(progress.style.width).toBe('80%')

    timeline.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(stub.video.currentTime).toBe(5)

    timeline.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    expect(stub.video.currentTime).toBe(10)
    expect(progress.style.width).toBe('100%')

    timeline.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    expect(stub.video.currentTime).toBe(0)
    expect(progress.style.width).toBe('0%')

    handle.destroy()
  })

  it('pointer men-scrub timeline dan menyimpan posisi saat dilepas', () => {
    const stub = createVideoStub({ paused: false, currentTime: 2, duration: 10 })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, stub.video)
    const timeline = handle.element.querySelector('.pip-timeline') as HTMLElement
    const progress = handle.element.querySelector('.pip-timeline-progress') as HTMLElement
    timeline.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 200, bottom: 18, width: 200, height: 18, x: 0, y: 0 }) as DOMRect

    timeline.dispatchEvent(
      new MouseEvent('pointerdown', { clientX: 100, button: 0, bubbles: true, cancelable: true }),
    )
    expect(progress.style.width).toBe('50%')
    expect(stub.video.currentTime).toBe(2)

    timeline.dispatchEvent(new MouseEvent('pointermove', { clientX: 150, bubbles: true }))
    expect(progress.style.width).toBe('75%')
    expect(stub.video.currentTime).toBe(2)

    timeline.dispatchEvent(new MouseEvent('pointerup', { clientX: 160, bubbles: true }))
    expect(stub.video.currentTime).toBe(8)
    expect(progress.style.width).toBe('80%')

    handle.destroy()
  })

  it('membersihkan elemen dan listener saat destroy', () => {
    vi.useFakeTimers()
    const { video } = createVideoStub({ paused: false })
    const pipDoc = createPipDoc()
    const handle = mountPipControls(pipDoc, video)
    pipDoc.body.appendChild(handle.element)

    handle.destroy()

    expect(handle.element.isConnected).toBe(false)
    expect(() => vi.advanceTimersByTime(5000)).not.toThrow()
  })
})
