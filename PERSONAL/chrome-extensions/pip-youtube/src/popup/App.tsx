import { useEffect, useState } from 'react'
import { PictureInPicture2 } from 'lucide-react'
import { Badge } from './components/ui/badge'
import { Card, CardContent } from './components/ui/card'
import { Switch } from './components/ui/switch'
import { DEFAULT_PAGE_STATUS, GET_STATUS_MESSAGE, type PageStatus } from '../shared/messages'
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEYS,
  readSettings,
  writeAutoPipEnabled,
  type Settings,
} from '../shared/settings'

async function requestTabStatus(tabId: number): Promise<PageStatus | null> {
  try {
    const status = (await chrome.tabs.sendMessage(tabId, {
      type: GET_STATUS_MESSAGE,
    })) as PageStatus | undefined
    return status ?? null
  } catch {
    // Tab bukan halaman YouTube atau content script belum termuat.
    return null
  }
}

async function fetchPopupStatus(): Promise<PageStatus> {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true })
    const youtubeTabs = await chrome.tabs.query({ url: 'https://www.youtube.com/*' })

    const activeStatus = activeTab?.id ? await requestTabStatus(activeTab.id) : null
    const otherStatuses = await Promise.all(
      youtubeTabs
        .filter((tab) => tab.id !== undefined && tab.id !== activeTab?.id)
        .map((tab) => requestTabStatus(tab.id as number)),
    )

    let pipOpen = activeStatus?.pipOpen ?? false
    let pipSupported = activeStatus?.pipSupported ?? false
    for (const tabStatus of otherStatuses) {
      if (!tabStatus) continue
      pipOpen = pipOpen || tabStatus.pipOpen
      pipSupported = pipSupported || tabStatus.pipSupported
    }

    return {
      isWatchPage: activeStatus?.isWatchPage ?? false,
      pipOpen,
      pipSupported,
    }
  } catch {
    return { ...DEFAULT_PAGE_STATUS }
  }
}

function StatusRow({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Badge variant={active ? 'default' : 'secondary'}>{value}</Badge>
    </div>
  )
}

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [status, setStatus] = useState<PageStatus | null>(null)

  useEffect(() => {
    let cancelled = false
    void readSettings().then((loaded) => {
      if (!cancelled) setSettings(loaded)
    })
    void fetchPopupStatus().then((loaded) => {
      if (!cancelled) setStatus(loaded)
    })

    const onStorageChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'local') return
      const change = changes[SETTINGS_STORAGE_KEYS.autoPipEnabled]
      if (!change) return
      const autoPipEnabled =
        typeof change.newValue === 'boolean' ? change.newValue : DEFAULT_SETTINGS.autoPipEnabled
      setSettings({ autoPipEnabled })
    }
    chrome.storage.onChanged.addListener(onStorageChanged)
    return () => {
      cancelled = true
      chrome.storage.onChanged.removeListener(onStorageChanged)
    }
  }, [])

  const handleToggle = async (checked: boolean) => {
    setSettings((previous) => ({ ...(previous ?? DEFAULT_SETTINGS), autoPipEnabled: checked }))
    try {
      await writeAutoPipEnabled(checked)
    } catch (error) {
      console.warn('[PiP YouTube] gagal menyimpan pengaturan', error)
      setSettings((previous) => ({ ...(previous ?? DEFAULT_SETTINGS), autoPipEnabled: !checked }))
    }
  }

  const autoPipEnabled = settings?.autoPipEnabled ?? DEFAULT_SETTINGS.autoPipEnabled
  const isLoadingStatus = status === null
  const isWatchPage = status?.isWatchPage ?? false
  const pipOpen = status?.pipOpen ?? false

  return (
    <main className="w-80 bg-background p-4 text-foreground">
      <header className="mb-3 flex items-center gap-2.5">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <PictureInPicture2 className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-sm font-semibold leading-tight">PiP YouTube</h1>
          <p className="text-xs text-muted-foreground">Video dan subtitle di jendela mengambang</p>
        </div>
      </header>

      <Card className="gap-0 py-3">
        <CardContent>
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <label htmlFor="auto-pip-switch" className="block text-sm font-medium leading-none">
                PiP otomatis
              </label>
              <p className="text-xs text-muted-foreground">Muncul saat tab YouTube tersembunyi</p>
            </div>
            <Switch
              id="auto-pip-switch"
              checked={autoPipEnabled}
              disabled={settings === null}
              onCheckedChange={(checked) => {
                void handleToggle(checked)
              }}
            />
          </div>
        </CardContent>
      </Card>

      <section
        aria-label="Status"
        className="mt-3 space-y-2.5 rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
      >
        <StatusRow
          label="Halaman tonton YouTube"
          value={isLoadingStatus ? 'Memeriksa…' : isWatchPage ? 'Ya' : 'Tidak'}
          active={!isLoadingStatus && isWatchPage}
        />
        <StatusRow
          label="Jendela PiP"
          value={isLoadingStatus ? 'Memeriksa…' : pipOpen ? 'Terbuka' : 'Tertutup'}
          active={!isLoadingStatus && pipOpen}
        />
      </section>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Tombol PiP di player YouTube tetap berfungsi walaupun PiP otomatis dimatikan.
      </p>
    </main>
  )
}
