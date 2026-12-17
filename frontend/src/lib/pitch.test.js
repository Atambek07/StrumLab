import { describe, expect, it } from 'vitest'
import { detectPitch, nearestString } from './pitch'

const sr = 44100
// Струна богата обертонами: основной тон + 2-я и 3-я гармоники.
const tone = (f, n = 4096) => Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / sr) + 0.3 * Math.sin((4 * Math.PI * f * i) / sr) + 0.15 * Math.sin((6 * Math.PI * f * i) / sr))

describe('detectPitch', () => {
  it.each([82.41, 110, 146.83, 196, 246.94, 329.63])('находит %s Гц', (f) => {
    expect(Math.abs(detectPitch(tone(f), sr) - f)).toBeLessThan(f * 0.005)
  })
  it('молчит на тишине', () => expect(detectPitch(new Float32Array(4096), sr)).toBe(-1))
})

describe('nearestString', () => {
  it('ближайшая струна и центы', () => {
    const r = nearestString(112)
    expect([r.note, r.string]).toEqual(['A', 5])
    expect(r.cents).toBeGreaterThan(30)
    expect(nearestString(80).string).toBe(6)
  })
})
