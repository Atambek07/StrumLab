// Тюнер: высота ноты по методу McLeod (нормированная самоподобность сигнала) и ближайшая открытая струна.
export const STRINGS = [
  { n: 6, note: 'E', ru: 'ми', hz: 82.41 }, { n: 5, note: 'A', ru: 'ля', hz: 110 }, { n: 4, note: 'D', ru: 'ре', hz: 146.83 },
  { n: 3, note: 'G', ru: 'соль', hz: 196 }, { n: 2, note: 'B', ru: 'си', hz: 246.94 }, { n: 1, note: 'E', ru: 'ми', hz: 329.63 },
]

// Частота основного тона в буфере или null, если звук слишком тихий или не похож на ноту.
// Берём первый высокий пик самоподобия, а не самый высокий: так бас не уходит на октаву вверх из-за обертонов.
export function detectPitch(buf, sr) {
  let rms = 0
  for (const v of buf) rms += v * v
  if (Math.sqrt(rms / buf.length) < 0.0015) return null // микрофон без усиления пишет тихо: порог низкий, шум отсекает проверка самоподобия ниже
  const minLag = Math.floor(sr / 700), maxLag = Math.min(Math.ceil(sr / 60), buf.length >> 1)
  const n = new Float32Array(maxLag + 2)
  for (let t = minLag; t <= maxLag + 1; t++) {
    let r = 0, m = 0
    for (let i = 0; i + t < buf.length; i++) { r += buf[i] * buf[i + t]; m += buf[i] * buf[i] + buf[i + t] * buf[i + t] }
    n[t] = m ? (2 * r) / m : 0
  }
  let best = 0
  for (let t = minLag; t <= maxLag; t++) best = Math.max(best, n[t])
  if (best < 0.6) return null
  for (let t = minLag + 1; t <= maxLag; t++) {
    if (n[t] >= 0.9 * best && n[t] >= n[t - 1] && n[t] >= n[t + 1]) {
      const a = n[t - 1], b = n[t], c = n[t + 1], d = a - 2 * b + c // парабола через три точки: доля лага
      return sr / (t + (d ? (0.5 * (a - c)) / d : 0))
    }
  }
  return null
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
// Какая нота звучит на самом деле (любая, не только открытые струны) и отклонение от неё в центах.
export function nearestNote(hz) {
  const m = 69 + 12 * Math.log2(hz / 440), r = Math.round(m)
  return { name: NOTES[((r % 12) + 12) % 12], octave: Math.floor(r / 12) - 1, cents: Math.round((m - r) * 100) }
}
const cents = (hz, ref) => 1200 * Math.log2(hz / ref)
// Струна и отклонение в центах (100 центов = полутон). Плюс — звучит выше, надо ослабить.
// lock — номер струны, которую настраиваем: октава не важна (микрофон телефона часто слышит струну октавой выше).
// Без lock — ближайшая струна; если звук ровно на октаву выше какой-то струны, а до ближайшей больше полутона,
// это та струна, услышанная октавой выше (у баса основной тон в телефоне почти не слышен).
// Такую догадку (octave: true) не отличить от другой струны, расстроенной на тон и больше (си на 220 Гц = ля октавой выше),
// поэтому экран не пишет «Ровно», а просит выбрать струну (lock).
export function nearestString(hz, lock = 0) {
  const fold = (c) => c - 1200 * Math.round(c / 1200)
  if (lock) { const s = STRINGS.find((x) => x.n === lock); return { ...s, cents: Math.round(fold(cents(hz, s.hz))) } }
  const near = (f) => STRINGS.reduce((a, b) => (Math.abs(cents(f, b.hz)) < Math.abs(cents(f, a.hz)) ? b : a))
  let s = near(hz), c = cents(hz, s.hz)
  for (const f of [hz / 2, hz / 4]) {
    const t = near(f), d = cents(f, t.hz)
    if (Math.abs(c) > 100 && Math.abs(d) < 30) return { ...t, cents: Math.round(d), octave: true } // догадка: это может быть и другая, сильно расстроенная струна
  }
  return { ...s, cents: Math.round(c) }
}
