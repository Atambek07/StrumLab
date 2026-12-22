import { api } from './api'
import { canLoad, savedText, withText } from './texts'

let strums = null
export function getStrums() {
  strums ??= api('strums/').catch((e) => { strums = null; throw e })
  return strums
}
// Ключ — строка: числовые id песен и 'web' (песня, открытая с сайта и ещё не сохранённая).
const songs = new Map()
export async function getSong(id, force = false) {
  if (!force && songs.has(String(id))) return songs.get(String(id))
  if (id === 'web') { const e = new Error('Песня с сайта больше не открыта: найди её заново'); e.status = 404; throw e }
  const s = await api(`songs/${id}/`)
  if (canLoad(s)) withText(s, savedText(s.source_url)) // текст, уже загруженный на телефон
  songs.set(String(id), s)
  return s
}
export const putSong = (id, s) => songs.set(String(id), s)
export const peekSong = (id) => songs.get(String(id))
export const forgetSong = (id) => songs.delete(String(id))
