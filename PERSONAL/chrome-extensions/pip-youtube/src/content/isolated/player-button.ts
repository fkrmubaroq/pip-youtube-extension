import { findPlayerRightControls, isWatchUrl } from '../selectors'
import buttonStyles from './player-button.css?inline'

const BUTTON_ID = 'pip-youtube-toggle-button'
const STYLE_ID = 'pip-youtube-toggle-button-style'
const SVG_NS = 'http://www.w3.org/2000/svg'

function createButtonIcon(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '2')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')

  const path = doc.createElementNS(SVG_NS, 'path')
  path.setAttribute('d', 'M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4')
  svg.appendChild(path)

  const rect = doc.createElementNS(SVG_NS, 'rect')
  rect.setAttribute('width', '10')
  rect.setAttribute('height', '7')
  rect.setAttribute('x', '12')
  rect.setAttribute('y', '13')
  rect.setAttribute('rx', '2')
  svg.appendChild(rect)

  return svg
}

export interface PlayerButtonHandle {
  setPipOpen(open: boolean): void
  refresh(): void
}

export function mountPlayerButton(onToggle: () => void): PlayerButtonHandle {
  ensureStyles()

  const button = document.createElement('button')
  button.id = BUTTON_ID
  button.type = 'button'
  button.className = 'ytp-button pip-yt-button'
  button.appendChild(createButtonIcon(document))
  button.addEventListener('click', (event) => {
    event.preventDefault()
    event.stopPropagation()
    onToggle()
  })

  const handle: PlayerButtonHandle = {
    setPipOpen(open) {
      button.dataset.active = open ? 'true' : 'false'
      button.setAttribute('aria-pressed', open ? 'true' : 'false')
      const label = open ? 'Tutup Picture-in-Picture' : 'Buka Picture-in-Picture dengan subtitle'
      button.setAttribute('aria-label', label)
      button.title = label
    },
    refresh() {
      if (!isWatchUrl(location.href)) {
        button.remove()
        return
      }
      const controls = findPlayerRightControls(document)
      if (!controls) return
      if (button.parentElement !== controls) {
        controls.insertBefore(button, controls.firstChild)
      }
    },
  }

  handle.setPipOpen(false)
  handle.refresh()
  return handle
}

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = buttonStyles
  ;(document.head ?? document.documentElement).appendChild(style)
}
