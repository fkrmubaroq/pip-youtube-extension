export const SELECTORS = {
  video: 'video.html5-main-video',
  videoFallback: 'video',
  player: '#movie_player',
  captionWindowContainer: '.ytp-caption-window-container',
  captionWindow: '.caption-window',
  captionSegment: '.ytp-caption-segment',
  playerRightControls: '.ytp-right-controls',
} as const

export function isWatchUrl(href: string): boolean {
  try {
    const url = new URL(href)
    return url.hostname === 'www.youtube.com' && url.pathname === '/watch'
  } catch {
    return false
  }
}

export function isWatchPage(locationLike: Pick<Location, 'href'> = window.location): boolean {
  return isWatchUrl(locationLike.href)
}

export function findVideo(root: ParentNode = document): HTMLVideoElement | null {
  const player = findPlayer(root)
  return (
    player?.querySelector<HTMLVideoElement>(SELECTORS.video) ??
    root.querySelector<HTMLVideoElement>(SELECTORS.video) ??
    player?.querySelector<HTMLVideoElement>(SELECTORS.videoFallback) ??
    root.querySelector<HTMLVideoElement>(SELECTORS.videoFallback)
  )
}

export function findPlayer(root: ParentNode = document): HTMLElement | null {
  return root.querySelector<HTMLElement>(SELECTORS.player)
}

export function findCaptionContainer(root: ParentNode = document): HTMLElement | null {
  return root.querySelector<HTMLElement>(SELECTORS.captionWindowContainer)
}

export function findPlayerRightControls(root: ParentNode = document): HTMLElement | null {
  return root.querySelector<HTMLElement>(SELECTORS.playerRightControls)
}
