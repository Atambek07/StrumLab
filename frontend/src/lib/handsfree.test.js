import { describe, expect, it } from 'vitest'
import { motion, nodGate, pageKey } from './handsfree'

const frame = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); d.set([v, v, v, 255], (y * w + x) * 4) } return d }

describe('handsfree', () => {
  it('педаль: вперёд и назад', () => {
    expect(['PageDown', 'ArrowRight', ' ', 'PageUp', 'ArrowLeft', 'a'].map(pageKey)).toEqual(['next', 'next', 'next', 'prev', 'prev', null])
  })
  it('движение считается только в зоне головы', () => {
    const a = frame(80, 60, () => 100)
    expect(motion(a, frame(80, 60, (x, y) => (y < 20 && x > 30 && x < 50 ? 200 : 100)), 80, 60)).toBeGreaterThan(5)
    expect(motion(a, frame(80, 60, (x, y) => (y > 40 ? 250 : 100)), 80, 60)).toBe(0) // рука на струнах внизу кадра
  })
  it('кивок: короткий всплеск и покой — один раз, затем пауза', () => {
    const g = nodGate()
    const seq = [1, 2, 1, 30, 1, 2, 30, 35, 40, 1, 1, 30, 30, 1]
    expect(seq.map((s, i) => g(s, i * 100)).flatMap((f, i) => (f ? [i] : []))).toEqual([4]) // второй всплеск раньше паузы 1.2 с
    expect([30, 30, 1].map((s, i) => g(s, 2600 + i * 100)).some(Boolean)).toBe(true) // после паузы снова листает
  })
  it('шум камеры (всплески до 7) и долгое движение не листают', () => {
    const g = nodGate()
    expect([1.6, 0.5, 6.3, 6.3, 1.6, 0, 6.9, 6.9, 1, 7.4, 6.3, 0.5].map((s, i) => g(s, i * 100)).some(Boolean)).toBe(false)
    expect(Array.from({ length: 30 }, (_, i) => g(25, 2000 + i * 100)).some(Boolean)).toBe(false)
  })
  it('медленное движение (поёшь, качаешь головой) не листает', () => {
    const g = nodGate()
    expect(Array.from({ length: 40 }, (_, i) => g(4 + (i % 3), i * 100)).some(Boolean)).toBe(false)
  })
})
