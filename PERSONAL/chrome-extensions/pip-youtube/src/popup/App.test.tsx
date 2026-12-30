import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import type { PageStatus } from '../shared/messages'

interface ChromeMockOptions {
  autoPipEnabled?: boolean
  status?: Partial<PageStatus> | null
}

function installChromeMock(options: ChromeMockOptions = {}) {
  const store: Record<string, unknown> = {
    autoPipEnabled: options.autoPipEnabled ?? true,
  }
  const chromeMock = {
    storage: {
      local: {
        get: vi.fn(async (key: string) => ({ [key]: store[key] })),
        set: vi.fn(async (values: Record<string, unknown>) => {
          Object.assign(store, values)
        }),
      },
      onChanged: {
        addListener: vi.fn(),
        removeListener: vi.fn(),
      },
    },
    tabs: {
      query: vi.fn(async (_query: chrome.tabs.QueryInfo) => [
        { id: 7, url: 'https://www.youtube.com/watch?v=abc' },
      ]),
      sendMessage: vi.fn(async (_tabId: number, _message: unknown) => {
        if (options.status === null) throw new Error('Could not establish connection')
        return {
          isWatchPage: true,
          pipOpen: false,
          pipSupported: true,
          ...options.status,
        }
      }),
    },
  }
  vi.stubGlobal('chrome', chromeMock)
  return { chromeMock, store }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('App popup', () => {
  it('menampilkan status halaman tonton dan jendela PiP', async () => {
    installChromeMock({ status: { isWatchPage: true, pipOpen: true } })

    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('Ya')).toBeTruthy()
      expect(screen.getByText('Terbuka')).toBeTruthy()
    })
  })

  it('menampilkan status tidak untuk tab non-YouTube', async () => {
    installChromeMock({ status: null })

    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('Tidak')).toBeTruthy()
      expect(screen.getByText('Tertutup')).toBeTruthy()
    })
  })

  it('menyimpan sakelar PiP otomatis ke chrome.storage.local', async () => {
    const { chromeMock } = installChromeMock({ autoPipEnabled: true })

    render(<App />)

    const toggle = await screen.findByRole('switch', { name: 'PiP otomatis' })
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'))

    fireEvent.click(toggle)

    await waitFor(() => {
      expect(chromeMock.storage.local.set).toHaveBeenCalledWith({ autoPipEnabled: false })
      expect(toggle.getAttribute('aria-checked')).toBe('false')
    })
  })

  it('membaca status PiP dari tab YouTube lain saat tab aktif bukan YouTube', async () => {
    const { chromeMock } = installChromeMock({ status: { isWatchPage: false, pipOpen: true } })
    chromeMock.tabs.query.mockImplementation(async (query: chrome.tabs.QueryInfo) => {
      if (query.active) return [{ id: 1, url: 'https://example.com/' }]
      if (query.url) return [{ id: 7, url: 'https://www.youtube.com/watch?v=abc' }]
      return []
    })
    chromeMock.tabs.sendMessage.mockImplementation(async (tabId: number) => {
      if (tabId === 1) throw new Error('Could not establish connection')
      return { isWatchPage: true, pipOpen: true, pipSupported: true }
    })

    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('Tidak')).toBeTruthy()
      expect(screen.getByText('Terbuka')).toBeTruthy()
    })
  })
})
