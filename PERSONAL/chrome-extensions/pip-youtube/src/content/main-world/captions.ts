import { SELECTORS, findCaptionContainer } from '../selectors'

const WHITESPACE = /\s+/g

function elementText(element: Element): string {
  const inner = (element as HTMLElement).innerText
  if (typeof inner === 'string' && inner.length > 0) return inner
  const clone = element.cloneNode(true) as Element
  for (const br of Array.from(clone.querySelectorAll('br'))) {
    br.replaceWith('\n')
  }
  return clone.textContent ?? ''
}

function isHiddenWindow(element: HTMLElement): boolean {
  if (element.style.display === 'none' || element.style.visibility === 'hidden') return true
  const view = element.ownerDocument.defaultView
  if (!view) return false
  const style = view.getComputedStyle(element)
  return style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0'
}

/**
 * Membaca baris caption aktif dari container caption YouTube.
 * Caption otomatis dan terjemahan otomatis memakai elemen `.ytp-caption-segment` yang sama.
 */
export function readCaptionLines(root: ParentNode): string[] {
  const container =
    root instanceof Element && root.matches(SELECTORS.captionWindowContainer)
      ? root
      : root.querySelector<HTMLElement>(SELECTORS.captionWindowContainer)
  if (!container) return []

  const windows = Array.from(container.querySelectorAll<HTMLElement>(SELECTORS.captionWindow))
  const sources: HTMLElement[] = windows.length > 0 ? windows : [container as HTMLElement]
  const lines: string[] = []

  for (const source of sources) {
    if (windows.length > 0 && isHiddenWindow(source)) continue
    const segments = Array.from(source.querySelectorAll<HTMLElement>(SELECTORS.captionSegment))
    const raw = segments.length > 0 ? segments.map(elementText).join(' ') : elementText(source)
    const chunks = raw
      .split(/\r?\n/)
      .map((line) => line.replace(WHITESPACE, ' ').trim())
      .filter(Boolean)
    for (const line of chunks) {
      if (lines[lines.length - 1] !== line) lines.push(line)
    }
  }

  return lines
}

export class CaptionSync {
  private container: HTMLElement | null = null
  private observer: MutationObserver | null = null
  private rebindTimer: ReturnType<typeof setInterval> | null = null
  private lastKey: string | null = null

  constructor(
    private readonly sourceDoc: Document,
    private readonly overlay: HTMLElement,
  ) {
    this.overlay.classList.add('pip-captions')
    this.overlay.style.display = 'none'
  }

  start(): void {
    this.bind()
    this.rebindTimer = setInterval(() => {
      if (!this.container || !this.container.isConnected) this.bind()
    }, 1000)
  }

  stop(): void {
    this.observer?.disconnect()
    this.observer = null
    this.container = null
    if (this.rebindTimer !== null) {
      clearInterval(this.rebindTimer)
      this.rebindTimer = null
    }
    this.clear()
  }

  clear(): void {
    this.lastKey = ''
    this.render([])
  }

  private bind(): void {
    this.observer?.disconnect()
    const container = findCaptionContainer(this.sourceDoc)
    this.container = container
    if (!container) return
    this.observer = new MutationObserver(() => this.sync())
    this.observer.observe(container, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    })
    this.sync()
  }

  private sync(): void {
    const lines = this.container ? readCaptionLines(this.container) : []
    const key = lines.join('\n')
    if (key === this.lastKey) return
    this.lastKey = key
    this.render(lines)
  }

  private render(lines: string[]): void {
    if (lines.length === 0) {
      this.overlay.replaceChildren()
      this.overlay.style.display = 'none'
      return
    }
    const doc = this.overlay.ownerDocument
    const fragment = doc.createDocumentFragment()
    for (const line of lines) {
      const lineElement = doc.createElement('div')
      lineElement.className = 'pip-caption-line'
      lineElement.textContent = line
      fragment.appendChild(lineElement)
    }
    this.overlay.replaceChildren(fragment)
    this.overlay.style.display = 'block'
  }
}
