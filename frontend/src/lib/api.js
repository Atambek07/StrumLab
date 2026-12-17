const csrf = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] || ''
export const TIMEOUT_MS = 15000
// APK без сервера: всё хранится на телефоне (lib/local.js). Включается сборкой с VITE_LOCAL=1.
export const LOCAL = import.meta.env.VITE_LOCAL === '1'

function message(data, status) {
  if (status >= 500) return 'Сервер сейчас не отвечает как надо. Попробуй чуть позже.'
  if (!data) return `Ошибка (${status})`
  if (typeof data.detail === 'string') return data.detail
  const first = Object.values(data)[0]
  return Array.isArray(first) ? first[0] : typeof first === 'string' ? first : `Ошибка (${status})`
}

export async function api(path, { method = 'GET', body, timeout = TIMEOUT_MS } = {}) {
  if (LOCAL) return (await import('./local')).localApi(path, { method, body: body || {} })
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout) // медленная сеть: не висим бесконечно
  let r
  try {
    r = await fetch('/api/' + path, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    })
  } catch (err) {
    const e = new Error(err.name === 'AbortError' ? 'Сервер долго не отвечает. Проверь интернет и попробуй ещё раз.'
      : navigator.onLine === false ? 'Нет интернета. Подключись и попробуй ещё раз.' : 'Нет связи с сервером. Проверь интернет.')
    e.offline = true
    throw e
  } finally {
    clearTimeout(t)
  }
  if (r.status === 204) return null
  let data = null
  try { data = await r.json() } catch { /* пустой или не-JSON ответ */ }
  if (!r.ok) {
    const e = new Error(message(data, r.status))
    e.status = r.status
    e.data = data
    throw e
  }
  return data
}
