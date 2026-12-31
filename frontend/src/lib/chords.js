// Логика аккордов. Тот же алгоритм на сервере: backend/songs/chordpro.py — меняй оба вместе.
export const OPEN = {
  Am: 'x02210', Am7b5: 'x01013', A: 'x02220', Bm6: 'x20102', A7: 'x02020', Am7: 'x02010', Amaj7: 'x02120', Asus2: 'x02200', Asus4: 'x02230',
  C: 'x32010', C7: 'x32310', Cmaj7: 'x32000', Cadd9: 'x32030',
  D: 'xx0232', D6: 'xx0202', Dm: 'xx0231', D7: 'xx0212', Dm7: 'xx0211', Dmaj7: 'xx0222', Dsus2: 'xx0230', Dsus4: 'xx0233',
  E: '022100', Em: '022000', E7: '020100', Em7: '020000', Esus4: '022200',
  G: '320003', G7: '320001', Gmaj7: '320002', G6: '320000', C6: 'x32210', Fmaj7: 'xx3210', B7: 'x21202', Bm7: 'x20202',
  Dm7b5: 'xx0111', Ddim: 'xx0101', Ddim7: 'xx0101', Dm6: 'xx0201',
}
export const BARRE = {
  F: '133211', Fm: '133111', F7: '131211', 'F#': '244322', 'F#m': '244222', 'F#7': '242322', Gm: '355333',
  'G#': '466544', 'G#m': '466444', Bb: 'x13331', Bbm: 'x13321', B: 'x24442', Bm: 'x24432', Cm: 'x35543',
  'C#': 'x46664', 'C#m': 'x46654', Eb: 'x68886', Ebm: 'x68876',
  Bb7: 'x13131', Fm7: '131111', Gm7: '353333', Cm7: 'x35343', 'F#m7': '242222', 'C#m7': 'x46454', 'C#7': 'x46464', 'G#7': '464544', Eb7: 'x68686', Ebm7: 'x68676', 'G#m7': '464444', F6: 'xx3231', 'F#dim': 'xx4545', 'C#m7b5': 'x4545x', Gm7b5: '3x332x',
  'F#m7b5': '2x221x', Bm7b5: 'x2323x', Edim: 'xx2323', Em7b5: 'x7878x', Bbmaj7: 'x13231', Bdim: 'x2343x', 'F#sus4': '244422', Ebsus4: 'x68896', 'Ebm7b5': 'x6767x',
}
const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']
const ALIAS = { Db: 'C#', 'D#': 'Eb', Gb: 'F#', Ab: 'G#', 'A#': 'Bb', H: 'B', Cb: 'B', Fb: 'E' }
export const SUBS = { F: 'Fmaj7', Bm: 'Bm7', B: 'B7' }
export const CHORD_RE = /^[A-H](#|b)?(maj7|maj|m7|m|7|b5|sus2|sus4|add9|dim|aug|6|9)*(\/[A-H](#|b)?)?$/

export function splitChord(c) {
  const m = /^([A-H])(#|b)?(.*)$/.exec(c)
  if (!m) return null
  const r = m[1] + (m[2] || '')
  return { r: ALIAS[r] || r, s: m[3] }
}
export const normalize = (c) => { const p = splitChord(c); return p ? p.r + p.s : c }
export function transpose(c, k) {
  const p = splitChord(c)
  if (!p || NOTES.indexOf(p.r) < 0) return c
  return NOTES[(NOTES.indexOf(p.r) + k + 120) % 12] + p.s
}
// Свои исправления аккордов песни ({ было: стало } в исходной тональности), хранятся в настройках по id песни.
export const fixChord = (fixes, c) => (fixes && fixes[c]) || c
// Варианты замены для неправильного аккорда: мажор/минор, септаккорд, на полтона и тон выше/ниже.
export function fixOptions(c) {
  const p = splitChord(c)
  if (!p) return []
  const minor = p.s.startsWith('m') && !p.s.startsWith('maj')
  const base = [p.r + (minor ? '' : 'm'), p.r + (minor ? 'm7' : '7'), transpose(c, 1), transpose(c, -1), transpose(c, 2), transpose(c, -2)]
  return [...new Set(base.map(normalize))].filter((x) => x !== normalize(c))
}
export const substitute = (c) => SUBS[normalize(c)] || normalize(c)
export const isBarre = (c) => !OPEN[normalize(c).split('/')[0]]
// Варианты аппликатур; первый — основной. Выбор пользователя приходит через setVoicings (настройки).
export const VOICINGS = {
  G: ['320003', '320033', 'xx0003'], C: ['x32010', 'x32013', 'x35553'], Am: ['x02210', '577555'], Em: ['022000', 'x79987'],
  A: ['x02220', '577655'], E: ['022100', 'x79997'], D: ['xx0232', 'x57775'], F: ['133211', 'xx3211'], Bm: ['x24432', 'xx4432'],
}
let chosen = {}
export const setVoicings = (map) => { chosen = map || {} }
export const shapeOf = (c) => chosen[c] || OPEN[c] || BARRE[c] || OPEN[normalize(c).split('/')[0]] || BARRE[normalize(c).split('/')[0]] || null
export const showName = (c, h) => (h ? c.replace(/^B(?!b)/, 'H') : c)

export function chordsIn(text) {
  return [...new Set([...(text || '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim()).filter((c) => CHORD_RE.test(c)).map(normalize))]
}
// Как пишут на сайтах аккордов → как у нас: (G) → G, Dm7-5 → Dm7b5, C+ → Caug. Не аккорд → null.
export function cleanChord(t) {
  const c = t.replace(/^\((.+)\)$/, '$1').replace(/-5$/, 'b5').replace(/\+5?$/, 'aug')
  return CHORD_RE.test(c) ? c : null
}
// Разделители и повторы в строке аккордов: | - x2 (х2)
const FILLER = /^(\||-|–|\(?[xх×]\d+\)?|\(?\d+[xх×]\)?)$/i
export const isChordLine = (l) => { const t = l.trim().split(/\s+/).filter((x) => x && !FILLER.test(x)); return t.length > 0 && t.every(cleanChord) }
const bracketLine = (l) => l.trim().split(/\s+/).map(cleanChord).filter(Boolean).map((c) => '[' + c + ']').join(' ')

// Подписи частей с A–H: иначе «Esus E Esus E» стало бы подписью и аккорд Esus пропал бы.
const PART_EN = /^(bridge|chorus|coda|break|ending|end|fill)$/i
export function toChordPro(raw) {
  const L = (raw || '').replace(/\r/g, '').replace(/\t/g, '    ').split('\n'), out = []
  for (let i = 0; i < L.length; i++) {
    const l = L[i], next = L[i + 1]
    const br = l.match(/^\s*\[([^\]]+)\]\s*:?\s*(.*)$/) // amdm: «[Припев]:Am F» — подпись в скобках, не аккорд
    if (br && !cleanChord(br[1].trim())) {
      out.push('# ' + br[1].trim())
      if (br[2].trim()) out.push(isChordLine(br[2]) ? bracketLine(br[2]) : br[2])
      continue
    }
    const lab = l.match(/^\s*([^\s[][^:]{0,30}):\s+(\S.*)$/)
    if (lab && !isChordLine(l) && isChordLine(lab[2])) { out.push('# ' + lab[1].trim(), bracketLine(lab[2])); continue }
    const pre = l.match(/^\s*(\p{L}{2,20})\s+(\S.*)$/u) // «intro Am D Am D» — подпись без двоеточия
    if (pre && !cleanChord(pre[1]) && (!/^[A-H]/.test(pre[1]) || PART_EN.test(pre[1])) && isChordLine(pre[2]) && pre[2].split(/\s+/).filter(cleanChord).length >= 2) { out.push('# ' + pre[1], bracketLine(pre[2])); continue }
    if (/^\s*[^\s[].{0,30}:\s*$/.test(l) && !isChordLine(l)) { out.push('# ' + l.trim().slice(0, -1)); continue }
    if (isChordLine(l) && next != null && next.trim() && !isChordLine(next)) {
      let t = next
      for (const m of [...l.matchAll(/\S+/g)].reverse()) { const ch = cleanChord(m[0]), c = m.index; if (!ch) continue; t = t.padEnd(c); t = t.slice(0, c) + '[' + ch + ']' + t.slice(c) }
      out.push(t.replace(/\s+$/, '')); i++; continue
    }
    out.push(isChordLine(l) ? bracketLine(l) : l)
  }
  return out.join('\n')
}

// ChordPro → строки для отрисовки: подпись части, пустая строка или строка из сегментов {chord, word, rest}.
export function parseChordPro(text) {
  return (text || '').trim().split('\n').map((line) => {
    if (line.startsWith('#')) return { type: 'label', text: line.slice(1).trim() }
    if (!line.trim()) return { type: 'blank' }
    const parts = line.split(/\[([^\]]+)\]/), segs = [{ chord: null, word: '', rest: parts[0] }]
    for (let i = 1; i < parts.length; i += 2) {
      const rest = parts[i + 1] || '', word = /^\S*/.exec(rest)[0]
      segs.push({ chord: parts[i].trim(), word: word || ' ', rest: rest.slice(word.length) })
    }
    return { type: 'line', segs }
  })
}

// Наименьший капо, при котором все аккорды открытые; −1 — не получается.
export function capoFix(chords, shift, subs) {
  for (let k = 1; k <= 7; k++) {
    if (chords.every((c) => { const t = transpose(c, shift - k); return !isBarre(subs ? substitute(t) : t) })) return k
  }
  return -1
}

// Схема аккорда SVG из записи x02210 (6-я струна слева).
export function chordSVG(shape) {
  const f = [...(shape || 'xxxxxx')].map((c) => (c === 'x' ? -1 : +c)), played = f.filter((v) => v > 0)
  const base = played.length && Math.max(...played) > 4 ? Math.min(...played) : 1, rows = 4
  const x = (i) => 8 + i * 9, y = (j) => 16 + j * 11
  let g = ''
  for (let i = 0; i < 6; i++) g += `<line x1="${x(i)}" y1="${y(0)}" x2="${x(i)}" y2="${y(rows)}" stroke="currentColor" stroke-opacity=".5"/>`
  for (let j = 0; j <= rows; j++) g += `<line x1="${x(0)}" y1="${y(j)}" x2="${x(5)}" y2="${y(j)}" stroke="currentColor" stroke-width="${j || base > 1 ? 1 : 3}" stroke-opacity="${j ? 0.5 : 1}"/>`
  if (base > 1) g += `<text x="${x(5) + 4}" y="${y(1) - 3}" font-size="8" fill="currentColor">${base}</text>`
  const min = played.length ? Math.min(...played) : 0, lo = f.findIndex((v) => v >= 0)
  if (played.filter((v) => v === min).length >= 3 && f[5] === min && f[lo] === min)
    g += `<rect x="${x(lo) - 3.5}" y="${y(min - base + 1) - 9}" width="${x(5) - x(lo) + 7}" height="7" rx="3.5" class="dot"/>`
  f.forEach((v, i) => {
    if (v < 0) g += `<text x="${x(i)}" y="10" text-anchor="middle" font-size="8" fill="currentColor" fill-opacity=".7">×</text>`
    else if (v === 0) g += `<circle cx="${x(i)}" cy="7" r="2.6" fill="none" stroke="currentColor"/>`
    else g += `<circle cx="${x(i)}" cy="${y(v - base + 1) - 5.5}" r="3.6" class="dot"/>`
  })
  return `<svg viewBox="0 0 61 ${y(rows) + 3}" aria-hidden="true">${g}</svg>`
}

// Расстановка пальцев по аппликатуре (6-я струна первая): 1 — указательный … 4 — мизинец, 0 — открытая или не играем.
// Баре кладёт 1-й палец; остальные ноты — по ладам снизу вверх, на одном ладу — от толстой струны к тонкой (как в самоучителях).
// Где самоучители ставят пальцы иначе, чем даёт правило ниже: Em — средним и безымянным (удобно на Am и C).
const FINGERS = { '022000': '023000' }
export function fingering(shape) {
  if (FINGERS[shape]) return { fingers: [...FINGERS[shape]].map(Number), barre: null }
  const f = [...(shape || 'xxxxxx')].map((c) => (c === 'x' ? -1 : +c)), out = [0, 0, 0, 0, 0, 0]
  const pressed = f.map((v, i) => [v, i]).filter(([v]) => v > 0)
  if (!pressed.length) return { fingers: out, barre: null }
  const min = Math.min(...pressed.map(([v]) => v)), lo = f.findIndex((v) => v >= 0)
  let from = -1 // баре: тонкая струна на нижнем ладу и подряд до неё (мини-баре) или от самой толстой играемой
  if (f[5] === min) { from = 5; while (from > 0 && f[from - 1] === min) from-- }
  if (f[lo] === min && f.slice(lo).every((v) => v >= min)) from = lo
  const barre = from >= 0 && from < 5 ? { fret: min, from, to: 5 } : null
  let n = 1
  if (barre) { for (let i = barre.from; i <= 5; i++) if (f[i] === min) out[i] = 1; n = 2 }
  pressed.filter(([v, i]) => !(barre && v === min && i >= barre.from)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .forEach(([, i]) => { out[i] = Math.min(n++, 4) })
  return { fingers: out, barre }
}

// Что делает каждый палец при смене аккорда: stay — не отрывай, slide — скользи по той же струне, move — переставь, lift — убери, place — поставь.
export function fingerMoves(a, b) {
  const pos = (shape) => {
    const { fingers, barre } = fingering(shape), f = [...shape].map((c) => (c === 'x' ? -1 : +c)), m = {}
    fingers.forEach((n, i) => { if (n && !(barre && n === 1 && i !== barre.from)) m[n] = { string: i, fret: f[i], barre: n === 1 && barre ? barre : null } })
    return m
  }
  const A = pos(a), B = pos(b)
  return [1, 2, 3, 4].map((n) => {
    const p = A[n], q = B[n]
    if (!p && !q) return null
    const kind = !q ? 'lift' : !p ? 'place' : p.string === q.string && p.fret === q.fret && !p.barre === !q.barre ? 'stay' : p.string === q.string ? 'slide' : 'move'
    return { finger: n, kind, from: p || null, to: q || null }
  }).filter(Boolean)
}

// Описание аккорда по названию: тип и характер звучания.
const KIND = [[/^m7b5$/, 'полууменьшённый', 'напряжённый, тянет к разрешению'], [/^dim7?$/, 'уменьшённый', 'тревожный, переходный'], [/^aug$/, 'увеличенный', 'зыбкий, переходный'],
  [/^maj7$/, 'большой мажорный септаккорд', 'мягкий, мечтательный'], [/^m7$/, 'минорный септаккорд', 'мягкая грусть, джазовый оттенок'], [/^7$/, 'септаккорд', 'тянет к следующему аккорду'],
  [/^m6$/, 'минорный с секстой', 'грустный, с восточным оттенком'], [/^6$/, 'мажорный с секстой', 'светлый, старомодный'], [/^m$/, 'минор', 'грустный, лирический'],
  [/^sus2$/, 'с секундой вместо терции', 'прозрачный, ни грустный, ни весёлый'], [/^sus4$/, 'с квартой вместо терции', 'подвешенный, ждёт разрешения'], [/^add9$/, 'мажор с ноной', 'светлый, звонкий'],
  [/^(maj)?$/, 'мажор', 'светлый, бодрый']]
export function chordKind(name) {
  const p = splitChord(normalize(name).split('/')[0])
  const k = p && KIND.find(([re]) => re.test(p.s))
  return k ? { type: k[1], mood: k[2] } : { type: 'аккорд', mood: '' }
}

// Песня по частям для разучивания: подпись «# Припев» начинает часть, без подписей — блоки между пустыми строками.
// [{ name, text, chords }] — chords по порядку игры (каждый аккорд — такт).
export function songParts(text) {
  const parts = []
  let cur = null
  const open = (name) => { cur = { name, lines: [] }; parts.push(cur) }
  for (const line of (text || '').split('\n')) {
    if (line.startsWith('#')) { open(line.slice(1).trim()); continue }
    if (!line.trim()) { if (cur?.lines.length) cur = null; continue }
    if (!cur) open('')
    cur.lines.push(line)
  }
  let k = 0
  return parts.map((p) => ({ name: p.name || `Часть ${++k}`, text: p.lines.join('\n'), chords: [...p.lines.join('\n').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim()).filter((c) => CHORD_RE.test(c)) }))
    .filter((p) => p.chords.length)
}

// Схема песни для запоминания: «Куплет: Am Dm G C ×4». Части с одинаковыми аккордами склеены (count — сколько раз часть
// встречается), внутри части найден повторяющийся круг. [{ name, loop, times, tail, count }]; tail — неполный последний круг.
export function songScheme(text) {
  const out = []
  for (const p of songParts(text)) {
    const seq = p.chords, key = seq.join(' '), same = out.find((o) => o.key === key)
    if (same) { same.count++; continue }
    let per = seq.length
    for (let k = 1; k <= seq.length / 2; k++) if (seq.every((c, i) => c === seq[i % k])) { per = k; break }
    const times = Math.floor(seq.length / per)
    out.push({ key, name: /^Часть \d/.test(p.name) ? p.name : p.name.replace(/\s*\d+$/, ''), loop: seq.slice(0, per), times, tail: seq.slice(times * per), count: 1 })
  }
  return out
}

// «Наизусть»: что показывать в каждой строке на уровне 1–5 (индексы как в parseChordPro).
// 'all' — все аккорды; 'first' — только первый аккорд строки, остальные точкой; 'dots' — точки на месте аккордов; 'none' — только слова.
// Уровень 2: аккорды видны, пока часть встречается впервые; повтор части с теми же аккордами — точками.
export const MEMO_LEVELS = ['Все аккорды', 'Только первый раз', 'Первый в строке', 'Точки вместо аккордов', 'Только слова']
export function memoMask(lines, level) {
  if (level <= 1) return lines.map(() => 'all')
  if (level >= 3) return lines.map(() => (level === 3 ? 'first' : level === 4 ? 'dots' : 'none'))
  const out = new Array(lines.length).fill('all'), seen = new Set()
  let part = []
  const close = () => {
    const key = part.flatMap((i) => lines[i].segs.filter((x) => x.chord).map((x) => x.chord)).join(' ')
    if (key && seen.has(key)) part.forEach((i) => (out[i] = 'dots')); else seen.add(key)
    part = []
  }
  lines.forEach((l, i) => { if (l.type === 'line') part.push(i); else close() })
  close()
  return out
}

// Какой аккорд выучить следующим: для песен, где не хватает ровно одного аккорда, — сколько песен он откроет.
// Сравнение как в фильтре «Мои аккорды»: через замену (F → Fmaj7 и т. п.).
export function nextChords(songs, known, n = 3) {
  const k = new Set([...known, ...known.map(substitute)]), count = {}
  for (const s of songs) {
    const miss = [...new Set(chordsIn(s.text).map(substitute))].filter((c) => !k.has(c))
    if (miss.length === 1) count[miss[0]] = (count[miss[0]] || 0) + 1
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, n).map(([chord, songs]) => ({ chord, songs }))
}

// Насколько трудно перейти с a на b: сколько пальцев переставлять, плюс баре. Для «трудных переходов песни».
export function moveCost(a, b) {
  const sa = shapeOf(normalize(a)), sb = shapeOf(normalize(b))
  if (!sa || !sb || a === b) return 0
  const w = { move: 2, place: 1, slide: 1, lift: 0, stay: 0 }
  return fingerMoves(sa, sb).reduce((s, m) => s + w[m.kind], 0) + (isBarre(b) ? 3 : 0)
}
// Три самых трудных перехода песни (по порядку игры, без повторов пар).
export function hardMoves(text, map = (c) => c, n = 3) {
  const seq = chordsSeq(text).map(map), seen = new Map()
  for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]) seen.set(seq[i - 1] + '→' + seq[i], [seq[i - 1], seq[i]])
  return [...seen.values()].map(([a, b]) => ({ a, b, cost: moveCost(a, b) })).filter((x) => x.cost > 0).sort((x, y) => y.cost - x.cost).slice(0, n)
}
const chordsSeq = (text) => [...(text || '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim()).filter((c) => CHORD_RE.test(c))

export const STRUM_SYM = { D: '↓', U: '↑', X: '×', B: 'Б', '-': '·', 1: '1', 2: '2', 3: '3' }
// Ударов на долю: бой из 16 ячеек — шестнадцатые (восьмёрка: два длинных удара и частые), иначе восьмые.
export const stepsPerBeat = (p) => (p.length === 16 ? 4 : 2)
export const strumCounts = (p) => (p.length === 6 ? ['1', 'и', '2', 'и', '3', 'и']
  : p.length === 16 ? ['1', 'е', 'и', 'а', '2', 'е', 'и', 'а', '3', 'е', 'и', 'а', '4', 'е', 'и', 'а'] : ['1', 'и', '2', 'и', '3', 'и', '4', 'и'])

// Шкала для подсветки по темпу: каждый аккорд в тексте — один такт, по порядку. [{ line, seg }] — индексы в parseChordPro.
export function timeline(lines) {
  const out = []
  lines.forEach((l, line) => l.type === 'line' && l.segs.forEach((s, seg) => s.chord && out.push({ line, seg })))
  return out
}

// ===== То же, что на сервере (backend/songs/chordpro.py): нужно офлайн-режиму APK =====
export const needsBarre = (chords, withSubs = false) => chords.some((c) => isBarre(withSubs ? substitute(c) : c))
export function difficulty(text) {
  const chords = chordsIn(text)
  if (!chords.length) return 1
  const lines = (text || '').split('\n').filter((l) => l.includes('['))
  const perLine = lines.reduce((s, l) => s + (l.match(/\[[^\]]+\]/g) || []).length, 0) / Math.max(lines.length, 1)
  return Math.min(1 + (chords.length >= 5) + (chords.length >= 7) + 2 * needsBarre(chords, true) + (perLine >= 3), 5)
}
const FOLD = { ң: 'н', ө: 'о', ү: 'у', ё: 'е', ә: 'а', ғ: 'г', қ: 'к', ұ: 'у', һ: 'х', і: 'и' }
export const foldSearch = (s) => (s || '').toLowerCase().replace(/[ңөүёәғқұһі]/g, (c) => FOLD[c])

const META = { title: 'title', t: 'title', artist: 'artist', subtitle: 'artist', st: 'artist', key: 'key', capo: 'capo', tempo: 'bpm' }
const SECTION = { start_of_chorus: 'Припев', soc: 'Припев', start_of_verse: 'Куплет', sov: 'Куплет', start_of_bridge: 'Бридж', sob: 'Бридж', start_of_tab: 'Табулатура', sot: 'Табулатура' }
// Несколько песен ChordPro ({title: …} разделяет) → [{title, artist, key, capo, bpm, text, chords}].
export function splitSongs(raw) {
  const songs = []
  let cur = null
  const start = (title = '') => { cur = { title: title.slice(0, 200), artist: '', lines: [] }; songs.push(cur) }
  for (const line of (raw || '').replace(/\r/g, '').split('\n')) {
    const m = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i.exec(line.trim())
    if (m) {
      const name = m[1].toLowerCase(), val = (m[2] || '').trim(), field = META[name]
      if (field === 'title') { start(val); continue }
      if (!cur) start()
      if (field === 'capo' || field === 'bpm') cur[field] = /^\d+$/.test(val) ? +val : null
      else if (field) cur[field] = val.slice(0, 200)
      else if (SECTION[name]) cur.lines.push('# ' + SECTION[name])
      else if (['comment', 'c', 'ci'].includes(name)) cur.lines.push('# ' + val)
      continue
    }
    if (!cur) { if (!line.trim()) continue; start() }
    cur.lines.push(line)
  }
  return songs.map(({ lines, ...s }) => { const text = toChordPro(lines.join('\n').trim()); return { ...s, text, chords: chordsIn(text) } })
}
