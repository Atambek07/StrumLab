import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

const ok = (data, status = 200) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(data) })
afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it('возвращает данные и шлёт CSRF', async () => {
    document.cookie = 'csrftoken=abc'
    const f = vi.fn(() => ok({ a: 1 }))
    vi.stubGlobal('fetch', f)
    expect(await api('x/', { method: 'POST', body: { b: 2 } })).toEqual({ a: 1 })
    expect(f.mock.calls[0][1].headers['X-CSRFToken']).toBe('abc')
  })
  it('понятные сообщения об ошибках', async () => {
    vi.stubGlobal('fetch', () => ok({ title: ['Придумай название'] }, 400))
    await expect(api('x/')).rejects.toThrow('Придумай название')
    vi.stubGlobal('fetch', () => ok(null, 502))
    await expect(api('x/')).rejects.toThrow('Сервер сейчас не отвечает')
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(api('x/')).rejects.toMatchObject({ offline: true })
  })
  it('обрывает долгий запрос', async () => {
    vi.stubGlobal('fetch', (_, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))))
    await expect(api('x/', { timeout: 20 })).rejects.toThrow('долго не отвечает')
  })
})
