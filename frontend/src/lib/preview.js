// 30-секундный отрывок оригинала из Deezer — сверить тон и ритм на слух. Звук не сохраняется, только играется.
// В APK запрос нативный (CapacitorHttp), в браузере Deezer не даёт CORS — там кнопка просто сообщит об ошибке.
import { TIMEOUT_MS } from './api'

const norm = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// Первый трек, где совпали начало названия и первое имя исполнителя (без «feat.» и соавторов).
export function pickTrack(list, title, artist) {
  const t = norm(title).slice(0, 12), a = norm(String(artist || '').split(/\s*(?:&|,|feat\.?|ft\.?)\s*/i)[0]).slice(0, 5)
  if (!t || !a) return null // без исполнителя легко попасть на чужую песню
  return (list || []).find((x) => x.preview && norm(x.title).includes(t) && norm(x.artist?.name).includes(a)) || null
}

const NOT_FOUND = 'Отрывок этой песни не нашёлся'
export async function findPreview(title, artist) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    const q = encodeURIComponent(`${String(artist || '').split(/\s*[&,]\s*/)[0]} ${title}`)
    const res = await fetch(`https://api.deezer.com/search?q=${q}`, { signal: ctl.signal })
    if (!res.ok) throw new Error('http')
    const tr = pickTrack((await res.json()).data, title, artist)
    if (!tr) throw new Error(NOT_FOUND)
    return tr.preview
  } catch (e) {
    throw new Error(e.message === NOT_FOUND ? NOT_FOUND : 'Отрывок не загрузился: нужен интернет') // сеть, таймаут, плохой ответ
  } finally { clearTimeout(timer) }
}
