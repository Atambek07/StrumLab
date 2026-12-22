// Полные тексты песен каталога: грузятся с сайта-источника и хранятся только на этом телефоне.
// В каталоге и репозитории текстов нет — авторские права; на телефоне это как сохранённая страница в браузере.
import { chordsIn, toChordPro } from './chords'
import { fetchSong, siteOf } from './fromsite'

const KEY = 'strumlab.texts.v1' // { ссылка на источник: текст в ChordPro }
const all = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
// Разбор при чтении: тексты, сохранённые старой версией, получают исправления разбора без повторной загрузки.
export const savedText = (url) => { const t = url && all()[url]; return t ? toChordPro(t) : null }
export const savedCount = () => Object.keys(all()).length

// Песня каталога, у которой текст можно взять с сайта.
export const canLoad = (s) => !!s && !s.is_own && !s.web && !!siteOf(s.source_url)
// Подставить полный текст в песню (аккорды пересчитываются по тексту).
export const withText = (s, text) => (text ? Object.assign(s, { text, chords: chordsIn(text), full: true }) : s)

export async function loadText(url) {
  const text = toChordPro((await fetchSong(url)).text)
  const m = all()
  m[url] = text
  try { localStorage.setItem(KEY, JSON.stringify(m)) } catch (e) { throw new Error('Память телефона заполнена: текст не сохранился') }
  return text
}
