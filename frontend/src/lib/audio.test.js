import { describe, expect, it } from 'vitest'
import { ksSamples } from './audio'

const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length)

describe('ksSamples', () => {
  it('звучит и затухает к концу, без выхода за предел', () => {
    const sr = 8000, f = 110, s = ksSamples(sr, f, 0.5)
    expect(s.length).toBe(4000)
    const period = Math.round(sr / f)
    expect(rms(s.slice(0, period))).toBeGreaterThan(0.05)
    expect(rms(s.slice(-period))).toBeLessThan(rms(s.slice(0, period)) / 10)
    expect(s.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true)
  })
})
