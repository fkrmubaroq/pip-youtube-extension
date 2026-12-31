const AUTO_HIDE_DELAY_MS = 2500
const SVG_NS = 'http://www.w3.org/2000/svg'

type PlayIconKind = 'play' | 'pause'

/**
 * Ikon dibuat lewat DOM API (bukan innerHTML) karena YouTube menerapkan
 * Trusted Types (`require-trusted-types-for 'script'`) di halaman dan
 * dokumen PiP yang diwarisi CSP-nya.
 */
function createPlayIcon(doc: Document, kind: PlayIconKind): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'currentColor')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')

  if (kind === 'play') {
    const path = doc.createElementNS(SVG_NS, 'path')
    path.setAttribute('d', 'M8 5.5v13l11-6.5z')
    svg.appendChild(path)
    return svg
  }

  for (const x of ['6', '14']) {
    const rect = doc.createElementNS(SVG_NS, 'rect')
    rect.setAttribute('x', x)
    rect.setAttribute('y', '5')
    rect.setAttribute('width', '4')
    rect.setAttribute('height', '14')
    rect.setAttribute('rx', '1')
    svg.appendChild(rect)
  }
  return svg
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const paddedSecs = String(secs).padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${paddedSecs}`
  }
  return `${minutes}:${paddedSecs}`
}

export interface PipControlsHandle {
  element: HTMLElement
  updatePlayState(): void
  destroy(): void
}

export function seekVideoBy(video: HTMLVideoElement, deltaSeconds: number): void {
  const current = Number.isFinite(video.currentTime) ? video.currentTime : 0
  const duration = Number.isFinite(video.duration) ? video.duration : Number.POSITIVE_INFINITY
  const next = Math.min(duration, Math.max(0, current + deltaSeconds))
  video.currentTime = Math.max(0, next)
}

function createButton(doc: Document, label: string, text = ''): HTMLButtonElement {
  const button = doc.createElement('button')
  button.type = 'button'
  button.className = 'pip-control-button'
  button.setAttribute('aria-label', label)
  button.title = label
  if (text) button.textContent = text
  return button
}

export function mountPipControls(pipDoc: Document, video: HTMLVideoElement): PipControlsHandle {
  const layer = pipDoc.createElement('div')
  layer.className = 'pip-control-layer'
  layer.dataset.visible = 'true'

  const wrapper = pipDoc.createElement('div')
  wrapper.className = 'pip-control-wrapper'

  const timelineRow = pipDoc.createElement('div')
  timelineRow.className = 'pip-timeline-row'
  const timeDisplay = pipDoc.createElement('span')
  timeDisplay.className = 'pip-time'

  const timeline = pipDoc.createElement('div')
  timeline.className = 'pip-timeline'
  timeline.tabIndex = 0
  timeline.setAttribute('role', 'slider')
  timeline.setAttribute('aria-label', 'Posisi putar')
  timeline.setAttribute('aria-valuemin', '0')
  timeline.setAttribute('aria-valuemax', '0')
  timeline.setAttribute('aria-valuenow', '0')

  const timelineTrack = pipDoc.createElement('div')
  timelineTrack.className = 'pip-timeline-track'
  const timelineProgress = pipDoc.createElement('div')
  timelineProgress.className = 'pip-timeline-progress'
  timelineTrack.appendChild(timelineProgress)
  timeline.appendChild(timelineTrack)

  const controlsBar = pipDoc.createElement('div')
  controlsBar.className = 'pip-controls'

  const backButton = createButton(pipDoc, 'Mundur 3 detik', '−3s')
  const playPauseButton = createButton(pipDoc, 'Jeda')
  const forwardButton = createButton(pipDoc, 'Maju 3 detik', '+3s')
  playPauseButton.classList.add('pip-control-play-pause')
  controlsBar.append(backButton, playPauseButton, forwardButton)
  timelineRow.append(timeDisplay, timeline)
  wrapper.append(timelineRow, controlsBar)
  layer.append(wrapper)

  let hideTimer: ReturnType<typeof setTimeout> | null = null
  let scrubbing = false
  let pendingRatio = 0

  const getDuration = (): number =>
    Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0

  const renderTimeline = (current: number, duration: number) => {
    const disabled = duration <= 0
    timeline.dataset.disabled = disabled ? 'true' : 'false'
    timeline.setAttribute('aria-disabled', disabled ? 'true' : 'false')
    timeline.setAttribute('aria-valuemax', String(duration))
    timeline.setAttribute('aria-valuenow', disabled ? '0' : String(current))
    timeline.setAttribute(
      'aria-valuetext',
      disabled ? 'Durasi belum tersedia' : `${formatTime(current)} / ${formatTime(duration)}`,
    )
    const percent = disabled ? 0 : clamp(current / duration, 0, 1) * 100
    timelineProgress.style.width = `${percent}%`
    timeDisplay.textContent = `${formatTime(current)} / ${disabled ? '--:--' : formatTime(duration)}`
  }

  const syncTimeline = () => {
    if (scrubbing) return
    const duration = getDuration()
    const current = Number.isFinite(video.currentTime) ? Math.max(0, video.currentTime) : 0
    if (duration <= 0) {
      renderTimeline(current, 0)
      return
    }
    renderTimeline(clamp(current, 0, duration), duration)
  }

  const seekToTime = (seconds: number) => {
    const duration = getDuration()
    if (duration <= 0) return
    const target = clamp(seconds, 0, duration)
    video.currentTime = target
    renderTimeline(target, duration)
  }

  const clearHideTimer = () => {
    if (hideTimer !== null) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
  }

  const scheduleHide = () => {
    clearHideTimer()
    if (video.paused || scrubbing) {
      layer.dataset.visible = 'true'
      return
    }
    hideTimer = setTimeout(() => {
      hideTimer = null
      if (!video.paused && !scrubbing) layer.dataset.visible = 'false'
    }, AUTO_HIDE_DELAY_MS)
  }

  const show = () => {
    layer.dataset.visible = 'true'
    scheduleHide()
  }

  const updatePlayState = () => {
    const paused = video.paused
    playPauseButton.replaceChildren(createPlayIcon(pipDoc, paused ? 'play' : 'pause'))
    const label = paused ? 'Putar' : 'Jeda'
    playPauseButton.setAttribute('aria-label', label)
    playPauseButton.title = label
    if (paused) show()
  }

  const onBackClick = () => {
    seekVideoBy(video, -3)
    syncTimeline()
    show()
  }

  const onForwardClick = () => {
    seekVideoBy(video, 3)
    syncTimeline()
    show()
  }

  const onPlayPauseClick = () => {
    if (video.paused) {
      void video.play().catch((error: unknown) => {
        console.debug('[PiP YouTube] gagal memutar video', error)
      })
    } else {
      video.pause()
    }
    show()
  }

  const ratioFromPointer = (event: PointerEvent): number => {
    const rect = timeline.getBoundingClientRect()
    if (rect.width <= 0) return 0
    return clamp((event.clientX - rect.left) / rect.width, 0, 1)
  }

  const onTimelinePointerDown = (event: PointerEvent) => {
    const duration = getDuration()
    if (duration <= 0) return
    if (typeof event.button === 'number' && event.button !== 0) return
    event.preventDefault()
    scrubbing = true
    pendingRatio = ratioFromPointer(event)
    try {
      timeline.setPointerCapture?.(event.pointerId)
    } catch {
      // Pointer capture tidak tersedia di lingkungan tertentu.
    }
    renderTimeline(pendingRatio * duration, duration)
    show()
  }

  const onTimelinePointerMove = (event: PointerEvent) => {
    if (!scrubbing) return
    const duration = getDuration()
    if (duration <= 0) return
    pendingRatio = ratioFromPointer(event)
    renderTimeline(pendingRatio * duration, duration)
  }

  const onTimelinePointerUp = (event: PointerEvent) => {
    if (!scrubbing) return
    scrubbing = false
    const duration = getDuration()
    try {
      timeline.releasePointerCapture?.(event.pointerId)
    } catch {
      // Abaikan bila capture sudah dilepas.
    }
    if (duration > 0) {
      pendingRatio = ratioFromPointer(event)
      const target = pendingRatio * duration
      video.currentTime = target
      renderTimeline(target, duration)
    }
    show()
  }

  const onTimelinePointerCancel = () => {
    if (!scrubbing) return
    scrubbing = false
    syncTimeline()
    show()
  }

  const onTimelineKeyDown = (event: KeyboardEvent) => {
    const duration = getDuration()
    if (duration <= 0) return
    const current = Number.isFinite(video.currentTime) ? video.currentTime : 0
    let handled = true
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        seekToTime(current - 3)
        break
      case 'ArrowRight':
      case 'ArrowUp':
        seekToTime(current + 3)
        break
      case 'Home':
        seekToTime(0)
        break
      case 'End':
        seekToTime(duration)
        break
      default:
        handled = false
    }
    if (handled) {
      event.preventDefault()
      event.stopPropagation()
      show()
    }
  }

  const onPointerActivity = () => show()
  const onFocusIn = () => show()
  const onFocusOut = () => scheduleHide()
  const onPlay = () => {
    updatePlayState()
    syncTimeline()
    scheduleHide()
  }
  const onPause = () => {
    updatePlayState()
    syncTimeline()
  }
  const onEnded = () => {
    updatePlayState()
    syncTimeline()
  }
  const onTimeUpdate = () => syncTimeline()
  const onDurationChange = () => syncTimeline()
  const onSeeking = () => syncTimeline()

  backButton.addEventListener('click', onBackClick)
  playPauseButton.addEventListener('click', onPlayPauseClick)
  forwardButton.addEventListener('click', onForwardClick)
  timeline.addEventListener('pointerdown', onTimelinePointerDown)
  timeline.addEventListener('pointermove', onTimelinePointerMove)
  timeline.addEventListener('pointerup', onTimelinePointerUp)
  timeline.addEventListener('pointercancel', onTimelinePointerCancel)
  timeline.addEventListener('keydown', onTimelineKeyDown)
  video.addEventListener('play', onPlay)
  video.addEventListener('pause', onPause)
  video.addEventListener('ended', onEnded)
  video.addEventListener('timeupdate', onTimeUpdate)
  video.addEventListener('durationchange', onDurationChange)
  video.addEventListener('loadedmetadata', onDurationChange)
  video.addEventListener('seeking', onSeeking)
  video.addEventListener('seeked', onSeeking)
  pipDoc.addEventListener('pointermove', onPointerActivity)
  pipDoc.addEventListener('pointerdown', onPointerActivity)
  pipDoc.addEventListener('keydown', onPointerActivity)
  layer.addEventListener('focusin', onFocusIn)
  layer.addEventListener('focusout', onFocusOut)

  updatePlayState()
  syncTimeline()
  scheduleHide()

  return {
    element: layer,
    updatePlayState,
    destroy() {
      clearHideTimer()
      backButton.removeEventListener('click', onBackClick)
      playPauseButton.removeEventListener('click', onPlayPauseClick)
      forwardButton.removeEventListener('click', onForwardClick)
      timeline.removeEventListener('pointerdown', onTimelinePointerDown)
      timeline.removeEventListener('pointermove', onTimelinePointerMove)
      timeline.removeEventListener('pointerup', onTimelinePointerUp)
      timeline.removeEventListener('pointercancel', onTimelinePointerCancel)
      timeline.removeEventListener('keydown', onTimelineKeyDown)
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('timeupdate', onTimeUpdate)
      video.removeEventListener('durationchange', onDurationChange)
      video.removeEventListener('loadedmetadata', onDurationChange)
      video.removeEventListener('seeking', onSeeking)
      video.removeEventListener('seeked', onSeeking)
      pipDoc.removeEventListener('pointermove', onPointerActivity)
      pipDoc.removeEventListener('pointerdown', onPointerActivity)
      pipDoc.removeEventListener('keydown', onPointerActivity)
      layer.removeEventListener('focusin', onFocusIn)
      layer.removeEventListener('focusout', onFocusOut)
      layer.remove()
    },
  }
}
