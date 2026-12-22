// Импорт песни по ссылке с amdm.ru, mychords.net и guitarsongs.club: страница → «аккорды над словами» для AddSong.
// В APK запрос идёт нативно (CapacitorHttp в capacitor.config.json), поэтому CORS не мешает.
import { TIMEOUT_MS } from './api'

export const SITES = ['amdm.ru', 'mychords.net', 'guitarsongs.club']

export function siteOf(url) {
  let u
  try { u = new URL((url || '').trim()) } catch { return null }
  if (!/^https?:$/.test(u.protocol)) return null
  const h = u.hostname.replace(/^www\./, '')
  return SITES.find((s) => h === s || h.endsWith('.' + s)) || null
}

const clean = (s) => (s || '').replace(/ /g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim()
const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '')

function amdm(doc) {
  const pre = doc.querySelector('pre[itemprop="chordsBlock"], pre.podbor__text')
  if (!pre) return null
  return { artist: txt(doc.querySelector('h1 [itemprop="byArtist"]')), title: txt(doc.querySelector('h1 [itemprop="name"]')), text: clean(pre.textContent) }
}

function mychords(doc) {
  const box = doc.querySelector('.w-words__text')
  if (!box) return null
  const lines = []
  for (const el of box.children) {
    const subs = el.querySelectorAll('.subline')
    if (subs.length) subs.forEach((s) => lines.push(s.textContent))
    else lines.push(el.textContent)
  }
  const crumbs = doc.querySelectorAll('.b-breadcrumbs [itemprop="itemListElement"] [itemprop="name"]')
  const artist = crumbs.length ? txt(crumbs[crumbs.length - 1]) : ''
  let title = txt(doc.querySelector('h1.b-title--song')) || doc.querySelector('meta[itemprop="name"]')?.content || ''
  if (artist && title.startsWith(artist + ',')) title = title.slice(artist.length + 1).trim()
  return { artist, title, text: clean(lines.join('\n')) }
}

// guitarsongs.club: песня в <tt>, строки разделены <br>; в заголовке «Guitar Songs Club - Исполнитель — Chords — Название».
function guitarsongs(doc) {
  const tt = [...doc.querySelectorAll('tt')].sort((a, b) => b.querySelectorAll('br').length - a.querySelectorAll('br').length)[0]
  if (!tt) return null
  const html = tt.innerHTML.replace(/\r?\n/g, '').replace(/<br\s*\/?>/gi, '\n')
  let text = clean(new DOMParser().parseFromString('<pre>' + html + '</pre>', 'text/html').body.textContent)
  // Кыргызские песни там начинаются абзацем-рекламой для поисковиков: убираем.
  if (/^[^\n]*Плеймаркет/i.test(text)) text = text.replace(/^[\s\S]*?\n\n/, '').trim()
  const parts = (doc.title || '').split(' — ')
  return { artist: parts.length > 2 ? parts[0].replace(/^Guitar Songs Club\s*-\s*/, '').trim() : '', title: parts.length > 2 ? parts[parts.length - 1].trim() : '', text }
}

export function parseSongPage(html, site) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const song = site === 'amdm.ru' ? amdm(doc) : site === 'mychords.net' ? mychords(doc) : guitarsongs(doc)
  if (!song || !song.text) throw new Error('На странице не нашлось аккордов. Открой страницу самой песни, а не поиск или список.')
  return song
}

export async function fetchSong(url) {
  const site = siteOf(url)
  if (!site) throw new Error(`Поддерживаются ссылки с ${SITES.join(', ')}`)
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  let res
  try { res = await fetch(url.trim(), { signal: ctl.signal }) } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Сайт не ответил вовремя' : 'Не удалось открыть страницу. Проверь интернет. В браузере сайт может не пустить: тогда скопируй текст вручную.')
  } finally { clearTimeout(t) }
  if (!res.ok) throw new Error(`Сайт ответил ошибкой ${res.status}`)
  return { ...parseSongPage(await res.text(), site), source_url: url.trim() }
}
