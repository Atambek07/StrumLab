// Проверка аккорда на слух: микрофон → спектр → какие струны звучат и нет ли лишней ноты.
import { shapeOf } from './chords'

const OPEN_MIDI = [40, 45, 50, 55, 59, 64] // E2 A2 D3 G3 B3 E4, 6-я струна первая
export const NOTE_RU = ['до', 'до♯', 'ре', 'ми♭', 'ми', 'фа', 'фа♯', 'соль', 'соль♯', 'ля', 'си♭', 'си']
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

// Что должна играть каждая струна: midi-нота или null (струну не играем).
export function chordStrings(name) {
  const sh = shapeOf(name)
  return sh ? [...sh].map((c, i) => (c === 'x' ? null : OPEN_MIDI[i] + +c)) : null
}

// Пик спектра в окне ±40 центов вокруг частоты.
function peak(mag, binHz, f) {
  const lo = Math.max(1, Math.floor((f * 2 ** (-0.4 / 12)) / binHz)), hi = Math.min(mag.length - 1, Math.ceil((f * 2 ** (0.4 / 12)) / binHz))
  let m = 0
  for (let k = lo; k <= hi; k++) if (mag[k] > m) m = mag[k]
  return m
}
// Звучание струны: основной тон; басы микрофон телефона почти не слышит в основном тоне — добавляем октаву,
// если она не обертон другой струны (D4 в G — 3-я гармоника соль, а не ре).
const stringLevel = (mag, binHz, m, over) => peak(mag, binHz, hz(m)) + (m < 52 && !over.has(m + 12) ? peak(mag, binHz, hz(m + 12)) : 0)

// 12 классов нот по пикам в диапазоне гитары (E2…E6). skip — ноты, которые звучат обертонами струн, а не сами по себе.
export function chroma(mag, binHz, skip = new Set()) {
  const c = new Array(12).fill(0)
  for (let m = 40; m <= 88; m++) if (!skip.has(m)) c[m % 12] += peak(mag, binHz, hz(m)) ** 2
  return c
}
// Шум: медиана спектра 70–2000 Гц (пиков нот мало, медиана их не замечает).
function noiseFloor(mag, binHz) {
  const a = Array.from(mag.subarray(Math.floor(70 / binHz), Math.ceil(2000 / binHz))).sort((x, y) => x - y)
  return a[a.length >> 1] || 0
}
// Обертоны струны: 3-я (+19 полутонов), 5-я (+28), 6-я (+31), 7-я (+34) гармоники дают ноты не из аккорда.
const OVERTONES = [19, 28, 31, 34]

// shortcut: струну, чья нота — октава другой струны (E4 в аккорде E), по звуку не отличить; такую «тишину» не ловим.
// mag — линейные амплитуды спектра, binHz — ширина бина. Ответ: { clean, strings: ['mute'|'ok'|'quiet'], extra: класс ноты | -1, match }.
export function judge(mag, binHz, name) {
  const strings = chordStrings(name)
  if (!strings) return null
  const pcs = new Set(strings.filter((m) => m != null).map((m) => m % 12))
  const over = new Set(strings.filter((m) => m != null).flatMap((m) => OVERTONES.map((d) => m + d)))
  const ch = chroma(mag, binHz, new Set([...over].filter((m) => !pcs.has(m % 12)))), total = ch.reduce((a, b) => a + b, 0) || 1
  const match = [...pcs].reduce((a, pc) => a + ch[pc], 0) / total
  const lv = strings.map((m) => (m == null ? 0 : stringLevel(mag, binHz, m, over)))
  const loud = lv.filter(Boolean).sort((a, b) => b - a)
  const ref = loud[Math.floor(loud.length / 2)] || 1 // медиана: одна громкая струна не делает остальные «тихими»
  const need = Math.max(ref * 0.1, noiseFloor(mag, binHz) * 4)
  // Струну с октавным двойником (E2 и E3 в Em) по звуку не отличить от двойника: её не ругаем.
  const twin = (m, i) => strings.some((x, j) => j !== i && x != null && (x - m) % 12 === 0)
  const state = strings.map((m, i) => (m == null ? 'mute' : lv[i] >= need || twin(m, i) ? 'ok' : 'quiet'))
  let extra = -1, best = 0.15
  ch.forEach((e, pc) => { if (!pcs.has(pc) && e / total > best) { best = e / total; extra = pc } })
  return { clean: match >= 0.75 && extra < 0 && !state.includes('quiet'), strings: state, extra, match }
}

// Почему удар не чистый — понятным языком. prev — аккорд до смены, candidates — аккорды песни.
// why: ok | late (ещё звучит прошлый аккорд) | wrong (звучит другой аккорд песни) | string (струны не звучат) | extra (лишняя нота) | dirty.
export function explain(mag, binHz, expected, prev = '', candidates = []) {
  const r = judge(mag, binHz, expected)
  if (!r) return null
  if (r.clean) return { ...r, why: 'ok' }
  let best = null
  for (const c of new Set(candidates)) {
    if (c === expected) continue
    const j = judge(mag, binHz, c)
    if (j && (!best || j.match > best.match)) best = { chord: c, match: j.match }
  }
  if (best && best.match >= 0.75 && best.match > r.match + 0.15) return { ...r, why: best.chord === prev ? 'late' : 'wrong', played: best.chord }
  const quiet = r.strings.map((x, i) => (x === 'quiet' ? 6 - i : 0)).filter(Boolean) // strings[0] — 6-я струна
  if (quiet.length) return { ...r, why: 'string', quiet }
  if (r.extra >= 0) return { ...r, why: 'extra', note: NOTE_RU[r.extra] }
  return { ...r, why: 'dirty' }
}
// Текст ошибки для итога; show — как писать аккорд (тон, нотация H).
export function whyText(r, expected, show = (c) => c) {
  if (r.why === 'late') return `поздно меняешь на ${show(expected)} — ещё звучит ${show(r.played)}`
  if (r.why === 'wrong') return `вместо ${show(expected)} звучит ${show(r.played)}`
  if (r.why === 'string') return `${show(expected)}: ${r.quiet.join(' и ')}-я струна не звучит — прижми сильнее или не задевай её соседним пальцем`
  if (r.why === 'extra') return `${show(expected)}: лишняя нота ${r.note} — какая-то струна звучит не та`
  return `${show(expected)} звучит грязно`
}

// Микрофон: ловим удар по струнам (резкий рост громкости), слушаем 0.25–0.6 с после него и судим.
// Микрофон без обработки (эхо и шумоподавление искажают струну): { ac, an, stop }. Общий для проверки на слух и тюнера.
export async function openMic(fftSize = 16384) {
  const C = window.AudioContext || window.webkitAudioContext
  if (!navigator.mediaDevices?.getUserMedia || !C) throw new Error('Телефон не даёт микрофон этому приложению')
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  } catch (e) {
    throw new Error(e.name === 'NotAllowedError' ? 'Нет доступа к микрофону. Разреши его для StrumLab в настройках телефона.' : 'Микрофон не включился: ' + e.message)
  }
  let ac
  try {
    ac = new C()
    ac.resume() // создан после await, без нажатия: на некоторых телефонах стартует на паузе
  } catch (e) { stream.getTracks().forEach((t) => t.stop()); throw new Error('Звук не включился: ' + e.message) }
  const an = ac.createAnalyser()
  an.fftSize = fftSize; an.smoothingTimeConstant = 0
  ac.createMediaStreamSource(stream).connect(an)
  return { ac, an, stop: () => { stream.getTracks().forEach((t) => t.stop()); ac.close() } }
}

export async function startListening({ chord, prev, candidates, onLevel, onResult }) {
  const { ac, an, stop: close } = await openMic()
  const time = new Float32Array(2048), db = new Float32Array(an.frequencyBinCount), binHz = ac.sampleRate / an.fftSize
  let floor = 0.01, prev0 = 0, onset = 0, acc = null, heard = '', before = '', quietSince = 0, stopped = false
  const timer = setInterval(() => {
    an.getFloatTimeDomainData(time)
    let s = 0
    for (const v of time) s += v * v
    const rms = Math.sqrt(s / time.length), now = performance.now()
    onLevel?.(Math.min(1, rms * 8))
    const jump = rms > prev0 * 1.6; prev0 = rms // удар — резкий рост, а не затухающий звон
    if (!onset) {
      floor = Math.max(0.002, floor * 0.97 + rms * 0.03)
      if (jump && rms > floor * 4 && rms > 0.01 && now - quietSince > 300) { onset = now; acc = null; heard = chord(); before = prev?.() || '' } // аккорд на момент удара
      return
    }
    const dt = now - onset
    if (dt >= 250 && dt <= 600) {
      an.getFloatFrequencyData(db)
      acc ??= new Float32Array(db.length)
      for (let k = 0; k < db.length; k++) acc[k] = Math.max(acc[k], 10 ** (db[k] / 20))
    } else if (dt > 600) {
      onset = 0; quietSince = now
      if (acc && heard === chord()) onResult(explain(acc, binHz, heard, before, candidates?.() || []), heard, before) // сменили аккорд во время удара — не судим
    }
  }, 40)
  return () => { if (stopped) return; stopped = true; clearInterval(timer); close() }
}
