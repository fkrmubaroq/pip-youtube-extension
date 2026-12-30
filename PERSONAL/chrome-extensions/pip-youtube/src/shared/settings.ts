export const SETTINGS_STORAGE_KEYS = {
  autoPipEnabled: 'autoPipEnabled',
} as const

export interface Settings {
  autoPipEnabled: boolean
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  autoPipEnabled: true,
}

export function normalizeSettings(stored: Partial<Record<keyof Settings, unknown>> | undefined): Settings {
  const value = stored?.autoPipEnabled
  return {
    autoPipEnabled: typeof value === 'boolean' ? value : DEFAULT_SETTINGS.autoPipEnabled,
  }
}

export async function readSettings(): Promise<Settings> {
  const key = SETTINGS_STORAGE_KEYS.autoPipEnabled
  const stored = await chrome.storage.local.get(key)
  return normalizeSettings({ autoPipEnabled: stored[key] })
}

export async function writeAutoPipEnabled(enabled: boolean): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_STORAGE_KEYS.autoPipEnabled]: enabled })
}
