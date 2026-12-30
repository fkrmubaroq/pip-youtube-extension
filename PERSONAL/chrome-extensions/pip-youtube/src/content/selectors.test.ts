import { describe, expect, it } from 'vitest'
import { isWatchUrl } from './selectors'

describe('isWatchUrl', () => {
  it('menerima halaman tonton youtube.com', () => {
    expect(isWatchUrl('https://www.youtube.com/watch?v=abc123')).toBe(true)
    expect(isWatchUrl('https://www.youtube.com/watch?v=abc123&t=42s&list=PL1')).toBe(true)
  })

  it('menolak halaman YouTube lain dan domain lain', () => {
    expect(isWatchUrl('https://www.youtube.com/')).toBe(false)
    expect(isWatchUrl('https://www.youtube.com/shorts/abc123')).toBe(false)
    expect(isWatchUrl('https://www.youtube.com/embed/abc123')).toBe(false)
    expect(isWatchUrl('https://m.youtube.com/watch?v=abc123')).toBe(false)
    expect(isWatchUrl('https://www.youtube.com.evil.test/watch?v=abc123')).toBe(false)
    expect(isWatchUrl('bukan url')).toBe(false)
  })
})
