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
  if (Math.sqrt(rms / buf.length) < 0.01) return null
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

// Ближайшая струна и отклонение в центах (100 центов = полутон). Плюс — звучит выше, надо ослабить.
export function nearestString(hz) {
  const s = STRINGS.reduce((a, b) => (Math.abs(Math.log2(hz / b.hz)) < Math.abs(Math.log2(hz / a.hz)) ? b : a))
  return { ...s, cents: Math.round(1200 * Math.log2(hz / s.hz)) }
}
