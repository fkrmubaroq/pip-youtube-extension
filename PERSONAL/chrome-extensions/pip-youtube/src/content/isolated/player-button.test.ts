// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://www.youtube.com/watch?v=test"}

import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountPlayerButton } from './player-button'

function setupPlayerDom(): void {
  document.body.innerHTML = `
    <div id="movie_player">
      <div class="ytp-right-controls">
        <button class="ytp-button ytp-subtitles-button" aria-label="Subtitles/closed captions"></button>
        <button class="ytp-button ytp-settings-button"></button>
      </div>
    </div>`
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('mountPlayerButton', () => {
  it('menempatkan tombol PiP di awal kontrol kanan player', () => {
    setupPlayerDom()
    const onToggle = vi.fn()
    const handle = mountPlayerButton(onToggle)

    const controls = document.querySelector('.ytp-right-controls') as HTMLElement
    const button = document.getElementById('pip-youtube-toggle-button') as HTMLButtonElement
    expect(button).not.toBeNull()
    expect(controls.firstElementChild).toBe(button)
    expect(button.querySelector('svg')).not.toBeNull()

    button.click()
    expect(onToggle).toHaveBeenCalledTimes(1)

    handle.setPipOpen(true)
    expect(button.dataset.active).toBe('true')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.getAttribute('aria-label')).toBe('Tutup Picture-in-Picture')

    handle.refresh()
    expect(document.querySelectorAll('#pip-youtube-toggle-button')).toHaveLength(1)
    expect(controls.firstElementChild).toBe(button)
  })

  it('memasang ulang tombol setelah kontrol player dirender ulang', () => {
    setupPlayerDom()
    const handle = mountPlayerButton(() => {})
    const button = document.getElementById('pip-youtube-toggle-button') as HTMLElement

    const controls = document.querySelector('.ytp-right-controls') as HTMLElement
    controls.innerHTML = '<button class="ytp-button ytp-settings-button"></button>'
    expect(button.isConnected).toBe(false)

    handle.refresh()

    expect(controls.firstElementChild).toBe(button)
  })
})
