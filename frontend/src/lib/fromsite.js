// Импорт песни по ссылке с amdm.ru, mychords.net и guitarsongs.club: страница → «аккорды над словами» для AddSong.
// В APK запрос идёт нативно (CapacitorHttp в capacitor.config.json), поэтому CORS не мешает.
import { TIMEOUT_MS } from './api'
import { foldSearch } from './chords'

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

// 429 «слишком много запросов»: ждём и повторяем, а пока сайт просит паузу, новые запросы к нему тоже ждут.
// shortcut: паузы фиксированные (или Retry-After до минуты) — если сайты начнут банить дольше, увеличить RETRY.
const RETRY = [2000, 5000, 15000]
const until = {} // хост → время, раньше которого к нему не ходим
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const waitFor = (retryAfter, attempt) => { const s = Number(retryAfter); return s > 0 ? Math.min(s, 60) * 1000 : RETRY[attempt] }

async function getHtml(url, attempt = 0) {
  const host = new URL(url).hostname
  if (until[host] > Date.now()) await sleep(until[host] - Date.now())
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  let res
  try { res = await fetch(url, { signal: ctl.signal }) } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Сайт не ответил вовремя' : 'Не удалось открыть сайт: проверь интернет.')
  } finally { clearTimeout(t) }
  if ((res.status === 429 || res.status === 503) && attempt < RETRY.length) {
    until[host] = Date.now() + waitFor(res.headers.get('Retry-After'), attempt)
    return getHtml(url, attempt + 1)
  }
  if (res.status === 429) throw Object.assign(new Error('Сайт просит подождать: слишком много запросов подряд. Попробуй через пару минут.'), { status: 429 })
  if (!res.ok) throw new Error(`Сайт ответил ошибкой ${res.status}`)
  return res.text()
}

export async function fetchSong(url) {
  const site = siteOf(url)
  if (!site) throw new Error(`Поддерживаются ссылки с ${SITES.join(', ')}`)
  return { ...parseSongPage(await getHtml(url.trim()), site), source_url: url.trim() }
}

// Язык по буквам: казахские, кыргызские, русские, латиница.
export const guessLang = (text, fallback = 'other') =>
  /[әғқұһі]/i.test(text) ? 'kk' : /[ңөү]/i.test(text) ? 'ky' : /[а-яё]/i.test(text) ? 'ru' : /[a-z]/i.test(text) ? 'en' : fallback

// Страница поиска сайта → [{ site, artist, title, url }].
export function parseSearch(html, site) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), out = []
  if (site === 'amdm.ru') {
    for (const td of doc.querySelectorAll('td.artist_name')) {
      const a = td.querySelectorAll('a.artist')
      if (a.length >= 2) out.push({ site, artist: txt(a[0]), title: txt(a[1]), url: a[1].getAttribute('href') })
    }
  } else {
    for (const a of doc.querySelectorAll('a[href^="/song/"]')) {
      const [artist, ...rest] = txt(a).split(' — ')
      out.push({ site, artist: rest.length ? artist.trim() : '', title: (rest.length ? rest.join(' — ') : artist).trim(), url: new URL(a.getAttribute('href'), 'https://ru2.guitarsongs.club').href })
    }
  }
  return out.filter((r) => siteOf(r.url) && r.title)
}

// guitarsongs.club на запрос по имени отдаёт ссылку на автора: берём авторов, у которых слово имени начинается со слова запроса.
export function matchedAuthors(html, q) {
  const words = foldSearch(q).split(/\s+/).filter(Boolean)
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const all = [...doc.querySelectorAll('a[href^="/author/"]')].map((a) => {
    const name = foldSearch(txt(a)).split(/\s+/)
    return { url: new URL(a.getAttribute('href'), 'https://ru2.guitarsongs.club').href, n: words.filter((w) => name.some((x) => x.startsWith(w))).length }
  })
  const best = Math.max(0, ...all.map((a) => a.n))
  return best ? all.filter((a) => a.n === best).slice(0, 2).map((a) => a.url) : []
}
async function guitarsongsSearch(q) {
  const html = await getHtml(`https://ru2.guitarsongs.club/search?q=${encodeURIComponent(q.trim())}`)
  const byAuthor = await Promise.allSettled(matchedAuthors(html, q).map((u) => getHtml(u).then((h) => parseSearch(h, 'guitarsongs.club'))))
  return [...byAuthor.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])), ...parseSearch(html, 'guitarsongs.club')]
}

// Ищем на двух сайтах сразу; что совпало со всеми словами запроса — выше. Один сайт упал — показываем другой.
export async function searchSites(q) {
  const enc = encodeURIComponent(q.trim())
  const got = await Promise.allSettled([
    getHtml(`https://amdm.ru/search/?q=${enc}`).then((h) => parseSearch(h, 'amdm.ru')),
    guitarsongsSearch(q),
  ])
  const lists = got.filter((r) => r.status === 'fulfilled').map((r) => r.value)
  if (!lists.length) throw got[0].reason
  return rankResults(lists, q)
}
export function rankResults(lists, q) {
  const merged = [], seen = new Set(), words = foldSearch(q).split(/\s+/).filter(Boolean)
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) lists.forEach((l) => { if (l[i] && !seen.has(l[i].url)) { seen.add(l[i].url); merged.push(l[i]) } })
  const score = (r) => { const h = foldSearch(`${r.artist} ${r.title}`); return words.filter((w) => h.includes(w)).length }
  return merged.map((r, i) => [score(r), i, r]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]).slice(0, 40)
}
