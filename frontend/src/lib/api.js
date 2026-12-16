const csrf = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] || ''

function message(data, status) {
  if (!data) return `Ошибка сервера (${status})`
  if (typeof data.detail === 'string') return data.detail
  const first = Object.values(data)[0]
  return Array.isArray(first) ? first[0] : typeof first === 'string' ? first : `Ошибка (${status})`
}

export async function api(path, { method = 'GET', body } = {}) {
  let r
  try {
    r = await fetch('/api/' + path, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    const e = new Error('Нет связи с сервером. Проверь интернет.')
    e.offline = true
    throw e
  }
  if (r.status === 204) return null
  let data = null
  try { data = await r.json() } catch { /* пустой ответ */ }
  if (!r.ok) {
    const e = new Error(message(data, r.status))
    e.status = r.status
    e.data = data
    throw e
  }
  return data
}
