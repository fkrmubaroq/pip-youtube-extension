import {
  BRIDGE_SOURCE,
  GET_STATUS_MESSAGE,
  TOGGLE_PIP_EVENT,
  isMainToIsolatedMessage,
  type IsolatedToMainMessage,
  type MainToIsolatedMessage,
  type PageStatus,
} from '../../shared/messages'
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEYS,
  readSettings,
  type Settings,
} from '../../shared/settings'
import { isWatchUrl } from '../selectors'
import { mountPlayerButton } from './player-button'

let latestStatus: PageStatus = {
  isWatchPage: isWatchUrl(location.href),
  pipOpen: false,
  pipSupported: false,
}

function postToMain(message: IsolatedToMainMessage): void {
  window.postMessage(message, '*')
}

function sendSettings(settings: Settings): void {
  postToMain({ source: BRIDGE_SOURCE, kind: 'settings', settings })
}

async function syncSettings(): Promise<void> {
  try {
    sendSettings(await readSettings())
  } catch (error) {
    console.warn('[PiP YouTube] gagal membaca pengaturan', error)
  }
}

const playerButton = mountPlayerButton(() => {
  document.dispatchEvent(new CustomEvent(TOGGLE_PIP_EVENT))
})

function refreshButton(): void {
  playerButton.refresh()
}

window.addEventListener('message', (event) => {
  if (event.source !== window) return
  if (!isMainToIsolatedMessage(event.data)) return
  const message: MainToIsolatedMessage = event.data
  if (message.kind === 'status') {
    latestStatus = message.status
    playerButton.setPipOpen(message.status.pipOpen)
  } else if (message.kind === 'request-settings') {
    void syncSettings()
  }
})

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (typeof message === 'object' && message !== null && (message as { type?: unknown }).type === GET_STATUS_MESSAGE) {
    const status: PageStatus = {
      isWatchPage: isWatchUrl(location.href),
      pipOpen: latestStatus.pipOpen,
      pipSupported: latestStatus.pipSupported,
    }
    sendResponse(status)
  }
  return false
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return
  const change = changes[SETTINGS_STORAGE_KEYS.autoPipEnabled]
  if (!change) return
  const autoPipEnabled =
    typeof change.newValue === 'boolean' ? change.newValue : DEFAULT_SETTINGS.autoPipEnabled
  sendSettings({ autoPipEnabled })
})

window.addEventListener('yt-navigate-finish', refreshButton)
window.addEventListener('yt-page-data-updated', refreshButton)
window.addEventListener('popstate', refreshButton)
setInterval(refreshButton, 1000)

void syncSettings()
postToMain({ source: BRIDGE_SOURCE, kind: 'request-status' })
