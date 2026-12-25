// Пополнение каталога: страницы с аккордами → строки backend/songs/data/<язык>.json (только аккорды по частям, без текста песни).
// Запуск: npx vite-node scripts/add-songs.mjs <kyrgyz|russian|...> <файл со ссылками, по одной в строке>
// После: python manage.py seed && python manage.py export_catalog
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { JSDOM } from 'jsdom'

globalThis.DOMParser = new JSDOM('').window.DOMParser
const { fetchSong } = await import('../src/lib/fromsite.js')
const { toChordPro, songParts } = await import('../src/lib/chords.js')

const DATA = new URL('../../backend/songs/data/', import.meta.url)
const [lang, listFile] = process.argv.slice(2)
if (!lang || !listFile) { console.error('нужно: <язык> <файл ссылок>'); process.exit(1) }

// Номер песни — следующий свободный по всем файлам: номера не повторяются и не меняются.
const all = readdirSync(DATA).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(new URL(f, DATA), 'utf8')))
let next = Math.max(...all.map((s) => s.id)) + 1
const have = new Set(all.map((s) => `${s.title}|${s.artist}`.toLowerCase()))
const haveUrl = new Set(all.map((s) => s.source_url))

function toEntry(song, id) {
  const seen = new Set() // повторы частей (второй куплет с теми же аккордами) не дублируем
  const sections = songParts(toChordPro(song.text)).map((p) => [p.name, p.chords]).filter(([, c]) => !seen.has(c.join()) && seen.add(c.join()))
  const n = sections.reduce((a, s) => a + s[1].length, 0)
  if (n < 4) throw new Error(`мало аккордов (${n})`)
  return { id, title: song.title, artist: song.artist, key: sections[0][1][0], sections, source_url: song.source_url }
}

const file = new URL(`${lang}.json`, DATA), lines = readFileSync(file, 'utf8').trimEnd().split('\n')
if (lines.at(-1) !== ']') throw new Error(`${lang}.json: ожидалась «]» в последней строке`)
const added = []
for (const url of readFileSync(listFile, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean)) {
  if (haveUrl.has(url)) { console.log('уже есть', url); continue }
  try {
    const song = await fetchSong(url)
    if (!song.title || !song.artist) throw new Error('нет названия или исполнителя')
    const k = `${song.title}|${song.artist}`.toLowerCase()
    if (have.has(k)) { console.log('уже есть', song.artist, '—', song.title); continue }
    const e = toEntry(song, next)
    next++; have.add(k); added.push(JSON.stringify(e))
    console.log('+', e.id, e.artist, '—', e.title, e.sections.map((s) => s[1].length).join('/'))
  } catch (err) { console.log('ПРОПУСК', url, err.message) }
  await new Promise((r) => setTimeout(r, 700)) // не нагружать сайт
}
if (added.length) {
  lines[lines.length - 2] = lines[lines.length - 2].replace(/,?$/, ',')
  lines.splice(lines.length - 1, 0, added.join(',\n'))
  writeFileSync(file, lines.join('\n') + '\n')
}
console.log(`добавлено ${added.length}`)
