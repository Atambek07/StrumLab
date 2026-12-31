import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ksSamples } from './audio'
import { detectPitch, nearestNote, nearestString } from './tuner'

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

  // Микрофон телефона: тихо (усиление выключено) и почти без основного тона у баса.
  const phone = (hz, amps, amp) => { const b = new Float32Array(4096); for (let i = 0; i < b.length; i++) b[i] = amp * amps.reduce((v, a, k) => v + a * Math.sin(2 * Math.PI * hz * (k + 1) * i / SR + k), 0); return b }
  it.each([[82.41, 6], [110, 5], [146.83, 4], [329.63, 1]])('тихий микрофон без основного тона: %s Гц → %i-я струна в строе, а не соседняя', (hz, n) => {
    const r = nearestString(detectPitch(phone(hz, [0, 1, 0.15, 0.7, 0.1, 0.4], 0.004), SR))
    expect(r.n).toBe(n)
    expect(Math.abs(r.cents)).toBeLessThan(10)
  })
  it('тихий шум — не нота', () => {
    expect(detectPitch(Float32Array.from({ length: 4096 }, () => (Math.random() - 0.5) * 0.01), SR)).toBeNull()
  })
  it('выбранная струна: сильно расстроенная си считается от си, октава не важна', () => {
    expect(nearestString(220, 2).cents).toBe(-200)
    expect(nearestString(196 * 2, 3).cents).toBe(0)
  })
  it('догадка «октавой выше» помечена: 220 Гц — может быть и ля, и сильно спущенная си', () => {
    expect(nearestString(220)).toMatchObject({ n: 5, octave: true })
    expect(nearestString(110).octave).toBeUndefined()
  })
  it('нота по частоте', () => {
    expect(nearestNote(440)).toEqual({ name: 'A', octave: 4, cents: 0 })
    expect(nearestNote(82.41).name).toBe('E')
    expect(nearestNote(155.56)).toMatchObject({ name: 'D#', octave: 3 })
  })
})
