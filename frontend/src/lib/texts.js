// Полные тексты песен каталога: грузятся с сайта-источника и хранятся только на этом телефоне.
// В каталоге и репозитории текстов нет — авторские права; на телефоне это как сохранённая страница в браузере.
import { chordsIn, toChordPro } from './chords'
import { fetchSong, siteOf } from './fromsite'

const KEY = 'strumlab.texts.v1' // { ссылка на источник: текст в ChordPro }
// Разобранные тексты держим в памяти: поиск спрашивает текст у каждой из ~500 песен, а разбор всего хранилища (~1 МБ)
// на каждый вопрос вешал телефон на секунды. Перечитываем, только если хранилище изменилось.
let raw = null, cache = {}
const conv = new Map() // ссылка → [сохранённый текст, он же после toChordPro]
function all() {
  const now = localStorage.getItem(KEY) || '{}'
  if (now !== raw) { raw = now; try { cache = JSON.parse(now) } catch { cache = {} } }
  return cache
}
// Разбор при чтении: тексты, сохранённые старой версией, получают исправления разбора без повторной загрузки.
export function savedText(url) {
  const t = url && all()[url]
  if (!t) return null
  const c = conv.get(url)
  if (c && c[0] === t) return c[1]
  const out = toChordPro(t)
  conv.set(url, [t, out])
  return out
}
export const savedCount = () => Object.keys(all()).length

// Песня каталога, у которой текст можно взять с сайта.
export const canLoad = (s) => !!s && !s.is_own && !s.web && !!siteOf(s.source_url)
// Подставить полный текст в песню (аккорды пересчитываются по тексту).
export const withText = (s, text) => (text ? Object.assign(s, { text, chords: chordsIn(text), full: true }) : s)

export async function loadText(url) {
  const text = toChordPro((await fetchSong(url)).text)
  const m = { ...all(), [url]: text }
  try { localStorage.setItem(KEY, JSON.stringify(m)) } catch (e) { throw new Error('Память телефона заполнена: текст не сохранился') }
  return text
}
