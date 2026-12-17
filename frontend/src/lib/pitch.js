// Определение высоты звука для тюнера: автокорреляция по лагам гитарного диапазона (60–500 Гц) с параболическим уточнением.
export function detectPitch(buf, sr, minF = 60, maxF = 500) {
  let rms = 0
  for (const x of buf) rms += x * x
  if (Math.sqrt(rms / buf.length) < 0.01) return -1 // тишина
  const minLag = Math.floor(sr / maxF), maxLag = Math.min(Math.ceil(sr / minF), buf.length - 2)
  const c = new Float32Array(maxLag + 2)
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let s = 0
    for (let j = 0; j < buf.length - lag; j++) s += buf[j] * buf[j + lag]
    c[lag] = s
  }
  let best = -1, pos = -1
  for (let lag = minLag; lag <= maxLag; lag++) if (c[lag] > best && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1]) { best = c[lag]; pos = lag }
  if (pos < 0) return -1
  // Первый пик, близкий к лучшему, — основной тон, а не октава ниже.
  for (let lag = minLag; lag < pos; lag++) if (c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1] && c[lag] > best * 0.9) { pos = lag; break }
  const x1 = c[pos - 1], x2 = c[pos], x3 = c[pos + 1], a = (x1 + x3 - 2 * x2) / 2, b = (x3 - x1) / 2
  return sr / (a ? pos - b / (2 * a) : pos)
}

export const STRINGS = [['E', 6, 82.41], ['A', 5, 110], ['D', 4, 146.83], ['G', 3, 196], ['B', 2, 246.94], ['E', 1, 329.63]]
export const cents = (f, ref) => 1200 * Math.log2(f / ref)
export function nearestString(f) {
  let best = STRINGS[0]
  for (const s of STRINGS) if (Math.abs(cents(f, s[2])) < Math.abs(cents(f, best[2]))) best = s
  return { note: best[0], string: best[1], target: best[2], cents: cents(f, best[2]) }
}
