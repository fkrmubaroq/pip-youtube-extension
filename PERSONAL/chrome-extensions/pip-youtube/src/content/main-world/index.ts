import {
  BRIDGE_SOURCE,
  TOGGLE_PIP_EVENT,
  isIsolatedToMainMessage,
  type MainToIsolatedMessage,
  type PageStatus,
} from '../../shared/messages'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import { findVideo, isWatchPage } from '../selectors'
import { PipController } from './pip'

type EnterPipDetails = MediaSessionActionDetails & { reason?: string }

const controller = new PipController({
  onStatusChange: () => publishStatus(),
})

function publishStatus(): void {
  const status: PageStatus = {
    isWatchPage: isWatchPage(),
    pipOpen: controller.isOpen,
    pipSupported: controller.supported,
  }
  const message: MainToIsolatedMessage = { source: BRIDGE_SOURCE, kind: 'status', status }
  window.postMessage(message, '*')
}

function requestSettings(): void {
  const message: MainToIsolatedMessage = { source: BRIDGE_SOURCE, kind: 'request-settings' }
  window.postMessage(message, '*')
}

function handleEnterPictureInPicture(details?: EnterPipDetails): void {
  const video = findVideo()
  if (!video) return
  const browserInitiated = details?.reason === 'contentoccluded' || document.visibilityState === 'hidden'
  if (browserInitiated && (video.paused || video.muted || video.volume === 0)) return
  void controller.enter(video)
}

/**
 * Sakelar mati tidak melepas handler sepenuhnya: handler kosong tetap mencegah
 * Auto PiP bawaan Chrome (142+) mengambil alih, sementara tombol manual tetap jalan.
 */
function registerAutoPip(enabled: boolean): void {
  try {
    const handler: MediaSessionActionHandler | null = enabled
      ? (details) => handleEnterPictureInPicture(details as EnterPipDetails | undefined)
      : () => undefined
    navigator.mediaSession.setActionHandler(
      'enterpictureinpicture' as unknown as MediaSessionAction,
      handler,
    )
  } catch (error) {
    console.debug('[PiP YouTube] Media Session enterpictureinpicture tidak didukung', error)
  }
}

function handleNavigation(): void {
  controller.syncWithPage()
  publishStatus()
}

window.addEventListener('message', (event) => {
  if (event.source !== window) return
  if (!isIsolatedToMainMessage(event.data)) return
  if (event.data.kind === 'settings') {
    registerAutoPip(event.data.settings.autoPipEnabled)
  } else if (event.data.kind === 'request-status') {
    publishStatus()
  }
})

document.addEventListener(TOGGLE_PIP_EVENT, () => {
  void controller.toggle()
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && controller.isOpen) {
    controller.exit()
  }
  publishStatus()
})

window.addEventListener('yt-navigate-start', handleNavigation)
window.addEventListener('yt-navigate-finish', handleNavigation)
window.addEventListener('yt-page-data-updated', handleNavigation)
window.addEventListener('popstate', handleNavigation)

setInterval(() => {
  if (controller.isOpen) controller.syncWithPage()
}, 1000)

registerAutoPip(DEFAULT_SETTINGS.autoPipEnabled)
requestSettings()
publishStatus()
