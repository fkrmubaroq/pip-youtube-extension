import { findPlayer, findVideo, isWatchPage } from '../selectors'
import { CaptionSync } from './captions'
import { mountPipControls, type PipControlsHandle } from './controls'

export interface PipWindowOptions {
  width: number
  height: number
}

export interface DocumentPipApi {
  requestWindow(options?: PipWindowOptions): Promise<Window>
}

export interface PipControllerOptions {
  doc?: Document
  win?: Window
  requestWindow?: (options: PipWindowOptions) => Promise<Window>
  isWatchPage?: () => boolean
  onStatusChange?: (pipOpen: boolean) => void
}

const PIP_WINDOW_STYLES = `
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  background: #000;
  overflow: hidden;
}
#pip-youtube-root {
  position: fixed;
  inset: 0;
  background: #000;
  overflow: hidden;
}
#pip-youtube-root video {
  position: absolute !important;
  inset: 0 !important;
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  max-height: none !important;
  margin: 0 !important;
  object-fit: contain !important;
  transform: none !important;
  opacity: 1 !important;
  visibility: visible !important;
  background: #000 !important;
  z-index: 0;
}
.pip-captions {
  position: absolute;
  left: 50%;
  bottom: 86px;
  transform: translateX(-50%);
  display: none;
  max-width: 92%;
  padding: 4px 10px;
  border-radius: 4px;
  background: rgba(8, 8, 8, 0.78);
  color: #fff;
  font-family: "YouTube Noto", Roboto, Arial, sans-serif;
  font-size: clamp(14px, 5.5vh, 22px);
  font-weight: 500;
  line-height: 1.35;
  text-align: center;
  pointer-events: none;
  white-space: pre-wrap;
  text-shadow: 0 0 2px rgba(0, 0, 0, 0.9);
}
.pip-caption-line + .pip-caption-line {
  margin-top: 2px;
}
.pip-control-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}
.pip-control-wrapper {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-family: Roboto, Arial, sans-serif;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}
.pip-control-layer[data-visible='true'] .pip-control-wrapper {
  opacity: 1;
  pointer-events: auto;
}
.pip-timeline-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.pip-time {
  flex: 0 0 auto;
  color: #fff;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  opacity: 0.9;
  white-space: nowrap;
  user-select: none;
}
.pip-timeline {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  height: 16px;
  cursor: pointer;
  touch-action: none;
}
.pip-timeline[data-disabled='true'] {
  cursor: default;
  opacity: 0.45;
  pointer-events: none;
}
.pip-timeline:focus-visible {
  outline: none;
}
.pip-timeline-track {
  position: relative;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.3);
  overflow: hidden;
  transition: height 0.12s ease;
}
.pip-timeline:hover .pip-timeline-track,
.pip-timeline:focus-visible .pip-timeline-track {
  height: 6px;
}
.pip-timeline:focus-visible .pip-timeline-track {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.pip-timeline-progress {
  width: 0%;
  height: 100%;
  border-radius: 999px;
  background: #ff4e45;
}
.pip-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.pip-control-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 30px;
  padding: 0 8px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
}
.pip-control-button:hover {
  background: rgba(255, 255, 255, 0.16);
}
.pip-control-button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 1px;
}
.pip-control-button svg {
  display: block;
  width: 18px;
  height: 18px;
}
`

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function getDocumentPip(win: Window): DocumentPipApi | undefined {
  return (win as Window & { documentPictureInPicture?: DocumentPipApi }).documentPictureInPicture
}

export class PipController {
  private readonly doc: Document
  private readonly win: Window
  private readonly requestWindowOption?: (options: PipWindowOptions) => Promise<Window>
  private readonly watchPageCheck: () => boolean
  private readonly onStatusChange?: (pipOpen: boolean) => void

  private pipWindow: Window | null = null
  private video: HTMLVideoElement | null = null
  private placeholder: Comment | null = null
  private originalParent: Node | null = null
  private originalNextSibling: Node | null = null
  private captionSync: CaptionSync | null = null
  private captionOverlay: HTMLElement | null = null
  private controls: PipControlsHandle | null = null
  private opening = false
  private lastSource = ''

  private readonly handlePipClosed = (): void => {
    this.restoreAfterClose()
  }

  private readonly handleVideoEmptied = (): void => {
    this.captionSync?.clear()
  }

  constructor(options: PipControllerOptions = {}) {
    this.doc = options.doc ?? document
    this.win = options.win ?? window
    this.requestWindowOption = options.requestWindow
    this.watchPageCheck = options.isWatchPage ?? (() => isWatchPage(this.win.location))
    this.onStatusChange = options.onStatusChange
  }

  get isOpen(): boolean {
    return this.pipWindow !== null && !this.pipWindow.closed
  }

  get supported(): boolean {
    return Boolean(getDocumentPip(this.win))
  }

  async enter(candidate?: HTMLVideoElement | null): Promise<boolean> {
    if (this.isOpen || this.opening) return false
    const video = candidate ?? findVideo(this.doc)
    if (!video) return false
    const requestWindow = this.resolveRequestWindow()
    if (!requestWindow) return false

    this.opening = true
    let pipWindow: Window | null = null
    try {
      pipWindow = await requestWindow(this.computeWindowSize(video))
      this.attach(pipWindow, video)
      return true
    } catch (error) {
      console.warn('[PiP YouTube] gagal membuka Document Picture-in-Picture', error)
      if (this.pipWindow || this.video || this.placeholder) {
        this.restoreAfterClose()
      }
      if (pipWindow) {
        try {
          pipWindow.close()
        } catch {
          // Jendela mungkin sudah tertutup.
        }
      }
      return false
    } finally {
      this.opening = false
    }
  }

  async toggle(candidate?: HTMLVideoElement | null): Promise<void> {
    if (this.isOpen) {
      this.exit()
      return
    }
    await this.enter(candidate)
  }

  exit(): void {
    const pipWindow = this.pipWindow
    if (!pipWindow) return
    try {
      pipWindow.close()
    } catch {
      // Jendela mungkin sudah ditutup oleh browser.
    }
    if (this.pipWindow) this.restoreAfterClose()
  }

  /**
   * Menyelaraskan PiP dengan halaman: menutup saat meninggalkan halaman tonton,
   * mengikuti elemen video baru, dan membersihkan caption saat sumber video berganti.
   */
  syncWithPage(): void {
    if (!this.isOpen) return
    if (!this.watchPageCheck()) {
      this.exit()
      return
    }
    const currentVideo = findVideo(this.doc)
    if (currentVideo && currentVideo !== this.video) {
      this.swapVideo(currentVideo)
      return
    }
    const source = this.video ? this.video.currentSrc || this.video.src || '' : ''
    if (source && source !== this.lastSource) {
      this.lastSource = source
      this.captionSync?.clear()
    }
  }

  private resolveRequestWindow(): ((options: PipWindowOptions) => Promise<Window>) | null {
    if (this.requestWindowOption) return this.requestWindowOption
    const api = getDocumentPip(this.win)
    if (!api) return null
    return (options) => api.requestWindow(options)
  }

  private computeWindowSize(video: HTMLVideoElement): PipWindowOptions {
    const ratio =
      video.videoWidth > 0 && video.videoHeight > 0 ? video.videoHeight / video.videoWidth : 9 / 16
    if (ratio >= 1) {
      return { width: clamp(Math.round(480 / ratio), 200, 480), height: 480 }
    }
    return { width: 480, height: clamp(Math.round(480 * ratio), 200, 480) }
  }

  private attach(pipWindow: Window, video: HTMLVideoElement): void {
    const pipDoc = pipWindow.document
    pipDoc.documentElement.style.cssText =
      'margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;'
    pipDoc.body.style.cssText = 'margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;'

    const style = pipDoc.createElement('style')
    style.textContent = PIP_WINDOW_STYLES
    pipDoc.head.appendChild(style)

    const root = pipDoc.createElement('div')
    root.id = 'pip-youtube-root'
    const overlay = pipDoc.createElement('div')
    overlay.className = 'pip-captions'
    overlay.setAttribute('aria-hidden', 'true')
    overlay.style.display = 'none'
    root.appendChild(overlay)

    // Siapkan seluruh DOM jendela PiP lebih dulu. Video baru dipindahkan setelah
    // root terpasang di body dokumen PiP, sehingga video langsung punya layout
    // dan tidak ada state setengah jadi bila pembuatan kontrol gagal.
    const controls = mountPipControls(pipDoc, video)
    root.appendChild(controls.element)
    pipDoc.body.appendChild(root)

    this.pipWindow = pipWindow
    this.video = video
    this.controls = controls
    this.lastSource = video.currentSrc || video.src || ''
    this.originalParent = video.parentNode
    this.originalNextSibling = video.nextSibling

    const placeholder = this.doc.createComment('pip-youtube-video')
    this.originalParent?.insertBefore(placeholder, video)
    this.placeholder = placeholder

    root.insertBefore(video, overlay)

    this.captionOverlay = overlay
    this.captionSync = new CaptionSync(this.doc, overlay)
    this.captionSync.start()

    video.addEventListener('emptied', this.handleVideoEmptied)
    pipWindow.addEventListener('pagehide', this.handlePipClosed)
    this.onStatusChange?.(true)
  }

  private swapVideo(nextVideo: HTMLVideoElement): void {
    const previous = this.video
    const root = this.pipWindow?.document.getElementById('pip-youtube-root')
    if (!root) return

    if (previous) previous.removeEventListener('emptied', this.handleVideoEmptied)
    this.controls?.destroy()
    this.controls = null
    this.captionSync?.clear()

    if (this.placeholder?.isConnected) this.placeholder.remove()

    this.originalParent = nextVideo.parentNode
    this.originalNextSibling = nextVideo.nextSibling
    const placeholder = this.doc.createComment('pip-youtube-video')
    this.originalParent?.insertBefore(placeholder, nextVideo)
    this.placeholder = placeholder

    root.insertBefore(nextVideo, this.captionOverlay)
    if (previous?.parentNode) previous.parentNode.removeChild(previous)

    this.video = nextVideo
    this.lastSource = nextVideo.currentSrc || nextVideo.src || ''
    nextVideo.addEventListener('emptied', this.handleVideoEmptied)

    this.captionSync?.stop()
    if (this.captionOverlay) {
      this.captionSync = new CaptionSync(this.doc, this.captionOverlay)
      this.captionSync.start()
    }
    const controls = mountPipControls(root.ownerDocument, nextVideo)
    root.appendChild(controls.element)
    this.controls = controls
  }

  private restoreAfterClose(): void {
    if (!this.pipWindow && !this.video) return
    const pipWindow = this.pipWindow
    const video = this.video

    this.captionSync?.stop()
    this.captionSync = null
    this.captionOverlay = null
    this.controls?.destroy()
    this.controls = null

    if (video) {
      video.removeEventListener('emptied', this.handleVideoEmptied)
      if (this.placeholder?.isConnected) {
        this.placeholder.replaceWith(video)
      } else if (this.originalParent?.isConnected) {
        const next =
          this.originalNextSibling && this.originalNextSibling.parentNode === this.originalParent
            ? this.originalNextSibling
            : null
        this.originalParent.insertBefore(video, next)
      } else {
        const fallback = findPlayer(this.doc) ?? this.doc.body
        fallback.appendChild(video)
      }
    }

    pipWindow?.removeEventListener('pagehide', this.handlePipClosed)
    this.pipWindow = null
    this.video = null
    this.placeholder = null
    this.originalParent = null
    this.originalNextSibling = null
    this.lastSource = ''
    this.onStatusChange?.(false)
  }
}
