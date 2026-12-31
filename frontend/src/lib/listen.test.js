import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ksSamples } from './audio'
import { chordStrings, explain, judge, whyText } from './listen'

const SR = 48000, N = 16384, OPEN = [82.41, 110, 146.83, 196, 246.94, 329.63]
// Бой по струнам синтезом Карплуса — Стронга (как звук приложения) → окно Ханна → БПФ → амплитуды.
function strum(shape, skip = -1, { bass = 1, noise = 0 } = {}) {
  const sig = new Float32Array(N)
  ;[...shape].forEach((c, i) => {
    if (c === 'x' || i === skip) return
    const s = ksSamples(SR, OPEN[i] * 2 ** (+c / 12), 0.8, 0.5), off = Math.round(SR * 0.25) // слушаем через 0.25 с после удара
    const g = i < 2 ? bass : 1
    for (let k = 0; k < N; k++) sig[k] += g * (s[off + k] || 0)
  })
  for (let k = 0; k < N; k++) sig[k] += noise * (Math.random() * 2 - 1)
  return fftMag(sig.map((v, k) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (N - 1)))))
}
function fftMag(x) {
  const re = Float64Array.from(x), im = new Float64Array(N)
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]] } }
  for (let len = 2; len <= N; len <<= 1) {
    const a = (-2 * Math.PI) / len
    for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k), p = i + k, q = p + len / 2
      const tr = re[q] * wr - im[q] * wi, ti = re[q] * wi + im[q] * wr
      re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti
    }
  }
  return Float32Array.from({ length: N / 2 }, (_, k) => Math.hypot(re[k], im[k]))
}
const BIN = SR / N
let seed
beforeEach(() => { seed = 7; vi.spyOn(Math, 'random').mockImplementation(() => ((seed = (seed * 16807) % 2147483647) / 2147483647)) })
afterEach(() => vi.restoreAllMocks())

describe('listen', () => {
  it('струны аккорда по аппликатуре', () => {
    expect(chordStrings('Am')).toEqual([null, 45, 52, 57, 60, 64])
    expect(chordStrings('Xyz')).toBeNull()
  })
  it.each(['Am', 'C', 'G', 'Em', 'D', 'Dm', 'E'])('чистый %s — чисто', (c) => {
    const r = judge(strum(chordStrings(c).map((m, i) => (m == null ? 'x' : m - [40, 45, 50, 55, 59, 64][i])).join('')), BIN, c)
    expect(r.clean).toBe(true)
    expect(r.strings.filter((s) => s === 'quiet')).toEqual([])
  })
  it('заглушённая 2-я струна в Am — «не слышно» именно её', () => {
    const r = judge(strum('x02210', 4), BIN, 'Am')
    expect(r.clean).toBe(false)
    expect(r.strings).toEqual(['mute', 'ok', 'ok', 'ok', 'quiet', 'ok'])
  })
  it('не тот лад: вместо Am сыграли Am7 (соль) — лишняя нота', () => {
    const r = judge(strum('x02010'), BIN, 'Am')
    expect(r.clean).toBe(false)
    expect(r.extra).toBe(7)
  })
  it('телефон: басы в 5 раз тише и шум — чистый E всё равно чистый, а без 3-й струны (соль♯) — нет', () => {
    expect(judge(strum('022100', -1, { bass: 0.2, noise: 0.02 }), BIN, 'E').clean).toBe(true)
    expect(judge(strum('022100', 3, { bass: 0.2, noise: 0.02 }), BIN, 'E').strings[3]).toBe('quiet')
  })
  it('сыграли совсем другой аккорд — не чисто', () => {
    expect(judge(strum('320003'), BIN, 'Am').clean).toBe(false)
  })

  it('объясняет ошибку: другой аккорд песни, опоздал со сменой, не звучит струна', () => {
    const song = ['Am', 'Dm', 'G', 'C']
    expect(explain(strum('x32010'), BIN, 'Am', 'G', song)).toMatchObject({ why: 'wrong', played: 'C' })
    expect(explain(strum('320003'), BIN, 'C', 'G', song)).toMatchObject({ why: 'late', played: 'G' })
    expect(explain(strum('x02210'), BIN, 'Am', 'G', song).why).toBe('ok')
    const q = explain(strum('x02210', 4), BIN, 'Am', '', song)
    expect(q).toMatchObject({ why: 'string', quiet: [2] })
    expect(whyText(q, 'Am')).toMatch(/^Am: 2-я струна не звучит/)
    expect(whyText({ why: 'late', played: 'G' }, 'C')).toBe('поздно меняешь на C — ещё звучит G')
  })
})
