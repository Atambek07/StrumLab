import { reactive } from 'vue'
import { shapeOf, stepsPerBeat } from './chords'

// Web Audio стартует только после нажатия пользователя (iPhone): вызывать из обработчиков клика.
let ac = null, out = null
const OPENF = [82.41, 110, 146.83, 196, 246.94, 329.63]
export function ctx() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) { window.dispatchEvent(new Event('strumlab:nosound')); return null }
    // Safari 17+: звук идёт даже при беззвучном режиме iPhone, как у плеера.
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    ac = new C()
    out = ac.createDynamicsCompressor() // шесть струн разом не перегружают динамик
    out.connect(ac.destination)
    window.dispatchEvent(new Event('strumlab:sound'))
  }
  if (ac.state === 'suspended') ac.resume()
  return ac
}

// Щипковая струна по Карплусу — Стронгу: шум в линии задержки длиной в период, усреднение гасит верха как у живой струны.
export function ksSamples(sr, f, seconds, bright = 0.6) {
  const n = Math.max(1, Math.floor(sr * seconds)), N = Math.max(2, Math.round(sr / f)), line = new Float32Array(N), res = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < N; i++) { lp += bright * (Math.random() * 2 - 1 - lp); line[i] = lp }
  const rho = Math.pow(0.001, 1 / (seconds * f)) // к концу звук тише на 60 дБ
  for (let i = 0, k = 0; i < n; i++, k = (k + 1) % N) {
    res[i] = line[k]
    line[k] = rho * 0.5 * (line[k] + line[(k + 1) % N])
  }
  return res
}
const bufs = new Map()
function string(f, d) {
  const key = f.toFixed(1) + '|' + d
  if (!bufs.has(key)) {
    const b = ac.createBuffer(1, Math.floor(ac.sampleRate * d), ac.sampleRate)
    b.copyToChannel(ksSamples(ac.sampleRate, f, d), 0)
    bufs.set(key, b)
  }
  return bufs.get(key)
}
function pluck(f, t, v, d) {
  d = Math.min(Math.max(d, 0.05), 2)
  const s = ac.createBufferSource(), g = ac.createGain()
  s.buffer = string(f, +d.toFixed(2))
  g.gain.setValueAtTime(v * 4, t); g.gain.setTargetAtTime(0, t + d * 0.85, 0.03)
  s.connect(g).connect(out); s.start(t); s.stop(t + d + 0.1)
}
function noise(t, v = 0.3) {
  const n = (ac.sampleRate * 0.05) | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0)
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter()
  f.type = 'highpass'; f.frequency.value = 1500; g.gain.value = v; s.buffer = b
  s.connect(f).connect(g).connect(out); s.start(t)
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
  if (ctx()) clickAt(ac.currentTime + 0.03 + at, acc)
}
function clickAt(t, acc) {
  const o = ac.createOscillator(), g = ac.createGain()
  o.frequency.value = acc ? 1600 : 1100
  g.gain.setValueAtTime(acc ? 0.25 : 0.13, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05)
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.06)
}

// Ритм вместо щелчков: кахон (в 4/4 бас на 1 и 3, шлепок на 2 и 4; в 3/4 бас на 1, шлепки на 2 и 3) и шейкер между долями.
let drum = false
export const setDrum = (on) => { drum = !!on }
function kick(t) {
  const o = ac.createOscillator(), g = ac.createGain()
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12)
  g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.26)
}
function hiss(t, v, freq, len, type = 'highpass') {
  const n = (ac.sampleRate * len) | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0)
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter()
  f.type = type; f.frequency.value = freq; g.gain.value = v; s.buffer = b
  s.connect(f).connect(g).connect(out); s.start(t)
}
function drumAt(t, i, per, beatsInBar) {
  const beat = Math.floor(i / per) % beatsInBar
  if (i % per === 0) {
    if (beatsInBar === 3 ? beat === 0 : beat % 2 === 0) kick(t)
    else { hiss(t, 0.5, 1800, 0.12, 'bandpass'); if (beatsInBar !== 3) kick(t) }
  } else hiss(t, 0.08, 6000, 0.05)
}

// Бой по восьмым: звук планируется вперёд (точно), подсветка доли догоняет через setTimeout.
export function createBeat() {
  let timer = 0
  const state = reactive({ on: false }) // реактивно: кнопки «играть/пауза» обновляются сами
  function start(get) {
    stop()
    if (!ctx()) return false
    let i = 0, next = ac.currentTime + 0.08
    state.on = true
    timer = setInterval(() => {
      const { pattern, bpm, chords, onStep, metronome } = get(), per = stepsPerBeat(pattern), slot = 60 / bpm / per, bar = pattern.length === 4 ? 8 : pattern.length
      if (next < ac.currentTime) next = ac.currentTime + 0.05 // в фоне таймер спал: не догоняем пропущенное, иначе все удары грянут разом
      while (next < ac.currentTime + 0.12) {
        const idx = i % pattern.length, ch = chords[Math.floor(i / bar) % chords.length], at = next
        if (pattern[idx] !== '-') hit(pattern[idx], ch, at)
        if (metronome && drum && metronome !== 'click') drumAt(at, i, per, bar / per)
        else if (metronome && i % per === 0) clickAt(at, i % bar === 0) // щелчок на каждую долю, сильная доля громче
        setTimeout(() => state.on && onStep(idx, ch), Math.max(0, (at - ac.currentTime) * 1000))
        next += slot; i++
      }
    }, 25)
    return true
  }
  function stop() { clearInterval(timer); state.on = false }
  return { start, stop, state }
}
