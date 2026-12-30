import type { Settings } from './settings'

export const BRIDGE_SOURCE = 'pip-youtube-bridge'
export const TOGGLE_PIP_EVENT = 'pip-youtube:toggle-pip'
export const GET_STATUS_MESSAGE = 'pip-youtube:get-status'

export interface PageStatus {
  isWatchPage: boolean
  pipOpen: boolean
  pipSupported: boolean
}

export const DEFAULT_PAGE_STATUS: Readonly<PageStatus> = {
  isWatchPage: false,
  pipOpen: false,
  pipSupported: false,
}

export type MainToIsolatedMessage =
  | { source: typeof BRIDGE_SOURCE; kind: 'status'; status: PageStatus }
  | { source: typeof BRIDGE_SOURCE; kind: 'request-settings' }

export type IsolatedToMainMessage =
  | { source: typeof BRIDGE_SOURCE; kind: 'settings'; settings: Settings }
  | { source: typeof BRIDGE_SOURCE; kind: 'request-status' }

interface BridgeEnvelope {
  source: typeof BRIDGE_SOURCE
  kind: string
}

function isBridgeEnvelope(data: unknown): data is BridgeEnvelope {
  if (typeof data !== 'object' || data === null) return false
  const record = data as { source?: unknown; kind?: unknown }
  return record.source === BRIDGE_SOURCE && typeof record.kind === 'string'
}

export function isPageStatus(value: unknown): value is PageStatus {
  if (typeof value !== 'object' || value === null) return false
  const status = value as Record<string, unknown>
  return (
    typeof status.isWatchPage === 'boolean' &&
    typeof status.pipOpen === 'boolean' &&
    typeof status.pipSupported === 'boolean'
  )
}

export function isMainToIsolatedMessage(data: unknown): data is MainToIsolatedMessage {
  if (!isBridgeEnvelope(data)) return false
  if (data.kind === 'request-settings') return true
  if (data.kind === 'status') {
    return isPageStatus((data as { status?: unknown }).status)
  }
  return false
}

export function isIsolatedToMainMessage(data: unknown): data is IsolatedToMainMessage {
  if (!isBridgeEnvelope(data)) return false
  if (data.kind === 'request-status') return true
  if (data.kind === 'settings') {
    const settings = (data as { settings?: { autoPipEnabled?: unknown } }).settings
    return typeof settings?.autoPipEnabled === 'boolean'
  }
  return false
}
