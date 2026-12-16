import { shapeOf } from './chords'

// Web Audio стартует только после нажатия пользователя (iPhone): вызывать из обработчиков клика.
let ac = null
const OPENF = [82.41, 110, 146.83, 196, 246.94, 329.63]
export function ctx() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C() }
  if (ac.state === 'suspended') ac.resume()
  return ac
}
function pluck(f, t, v, d) {
  const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter()
  o.type = 'sawtooth'; o.frequency.value = f
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + d)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(lp).connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.05)
}
function noise(t, v = 0.3) {
  const n = (ac.sampleRate * 0.05) | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0)
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter()
  f.type = 'highpass'; f.frequency.value = 1500; g.gain.value = v; s.buffer = b
  s.connect(f).connect(g).connect(ac.destination); s.start(t)
}
const freqs = (chord) => [...(/^[x0-9]{6}$/.test(chord) ? chord : shapeOf(chord) || 'x02210')].map((c, i) => (c === 'x' ? 0 : OPENF[i] * 2 ** (+c / 12)))

export function hit(step, chord, t) {
  if (!ctx()) return
  t = t ?? ac.currentTime
  const fs = freqs(chord), on = fs.filter(Boolean)
  if (step === 'D') on.forEach((f, j) => pluck(f, t + j * 0.012, 0.06, 1.3))
  else if (step === 'U') on.slice(-4).reverse().forEach((f, j) => pluck(f, t + j * 0.01, 0.045, 0.8))
  else if (step === 'X') { on.forEach((f, j) => pluck(f, t + j * 0.005, 0.05, 0.06)); noise(t) }
  else if (step === 'B') pluck(on[0], t, 0.12, 1.5)
  else if (fs[6 - step]) pluck(fs[6 - step], t, 0.09, 1.1)
}
export function strum(chord, o = {}) {
  if (!ctx()) return
  const t = ac.currentTime + 0.03 + (o.at || 0)
  let j = 0
  freqs(chord).forEach((f, i) => {
    if (!f) return
    const at = t + (j++ * (o.gap ?? 14)) / 1000, dead = (o.dead || []).includes(i)
    if (dead) { pluck(f, at, 0.03, 0.05); noise(at, 0.06); return }
    pluck(f, at, o.vol ?? 0.06, o.decay ?? 1.4)
    if (o.buzz && i >= 3) { pluck(f * 1.015, at, 0.035, 0.3); noise(at + 0.015, 0.1) }
  })
}
export function click(at, acc) {
  if (!ctx()) return
  const t = ac.currentTime + 0.03 + at, o = ac.createOscillator(), g = ac.createGain()
  o.frequency.value = acc ? 1600 : 1100
  g.gain.setValueAtTime(acc ? 0.25 : 0.13, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05)
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.06)
}

// Бой по восьмым: звук планируется вперёд (точно), подсветка доли догоняет через setTimeout.
export function createBeat() {
  let timer = 0
  const state = { on: false }
  function start(get) {
    stop()
    if (!ctx()) return false
    let i = 0, next = ac.currentTime + 0.08
    state.on = true
    timer = setInterval(() => {
      const { pattern, bpm, chords, onStep } = get(), slot = 30 / bpm, bar = pattern.length === 4 ? 8 : pattern.length
      while (next < ac.currentTime + 0.12) {
        const idx = i % pattern.length, ch = chords[Math.floor(i / bar) % chords.length], at = next
        if (pattern[idx] !== '-') hit(pattern[idx], ch, at)
        setTimeout(() => state.on && onStep(idx, ch), Math.max(0, (at - ac.currentTime) * 1000))
        next += slot; i++
      }
    }, 25)
    return true
  }
  function stop() { clearInterval(timer); state.on = false }
  return { start, stop, state }
}
