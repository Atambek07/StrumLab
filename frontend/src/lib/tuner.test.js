import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ksSamples } from './audio'
import { detectPitch, nearestString } from './tuner'

const SR = 48000
const pluck = (hz) => ksSamples(SR, hz, 0.5, 0.6).slice(4800, 4800 + 4096) // 0.1 с после щипка, 4096 отсчётов, как в тюнере
let seed
beforeEach(() => { seed = 3; vi.spyOn(Math, 'random').mockImplementation(() => ((seed = (seed * 16807) % 2147483647) / 2147483647)) })
afterEach(() => vi.restoreAllMocks())

describe('тюнер', () => {
  it.each([[82.41, 6], [110, 5], [146.83, 4], [196, 3], [246.94, 2], [329.63, 1]])('струна %s Гц → %i-я, без ошибки на октаву', (hz, n) => {
    const r = nearestString(detectPitch(pluck(hz), SR))
    expect(r.n).toBe(n)
    expect(Math.abs(r.cents)).toBeLessThan(10)
  })
  it('расстроенная струна: соль на четверть тона выше → +50 центов, «ослабь»', () => {
    const r = nearestString(detectPitch(pluck(196 * 2 ** (50 / 1200)), SR))
    expect(r.n).toBe(3)
    expect(r.cents).toBeGreaterThan(40)
    expect(r.cents).toBeLessThan(60)
  })
  it('тишина — не нота', () => {
    expect(detectPitch(new Float32Array(4096), SR)).toBeNull()
  })
})
