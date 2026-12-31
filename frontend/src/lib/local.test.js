import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exportData, localApi } from './local'

beforeEach(() => localStorage.clear())

describe('офлайн-режим', () => {
  it('каталог, поиск и фильтры', async () => {
    const all = await localApi('songs/?popular=1')
    expect(all.results.length).toBeGreaterThan(0)
    const nb = await localApi('songs/?no_barre=1')
    expect(nb.results.every((s) => s.barre_free_with_subs)).toBe(true)
  })
  it('своя песня: создать, найти без кыргызской раскладки, изменить, удалить', async () => {
    const s = await localApi('songs/', { method: 'POST', body: { title: 'Көк асман', raw: 'Припев:\nAm    F\nВечер над горой' } })
    expect([s.is_own, s.text, s.has_barre, s.barre_free_with_subs, s.key]).toEqual([true, '# Припев\n[Am]Вечер [F]над горой', true, true, 'Am'])
    expect((await localApi('songs/?q=кок')).results.map((x) => x.title)).toEqual(['Көк асман'])
    const my = await localApi('my/songs/')
    expect(my[0].status).toBe('want')
    await localApi(`my/songs/${my[0].id}/`, { method: 'PATCH', body: { status: 'know', notes: 'капо 2' } })
    expect((await localApi('my/songs/?status=know'))[0].notes).toBe('капо 2')
    await localApi(`songs/${s.id}/`, { method: 'PATCH', body: { title: 'Көк асман 2' } })
    await localApi(`songs/${s.id}/`, { method: 'DELETE' })
    expect(await localApi('my/songs/')).toEqual([])
  })
  it('ошибки как у сервера', async () => {
    await expect(localApi('songs/', { method: 'POST', body: { title: 'x', raw: 'без аккордов' } })).rejects.toMatchObject({ status: 400 })
    const catalogId = (await localApi('songs/')).results[0].id
    await expect(localApi(`songs/${catalogId}/`, { method: 'DELETE' })).rejects.toMatchObject({ status: 403 })
    await expect(localApi('songs/999999/')).rejects.toMatchObject({ status: 404 })
  })
  it('сет-листы и импорт пачкой', async () => {
    const r = await localApi('my/import/', { method: 'POST', body: { chordpro: '{title: Апам}\n[Am]a [Dm]b\n{title: Жол}\nEm   C\nЖол', status: 'learn' } })
    expect(r.created).toBe(2)
    const ids = (await localApi('my/songs/')).map((m) => m.song.id)
    const set = await localApi('my/setlists/', { method: 'POST', body: { name: 'Костёр', song_ids: ids } })
    expect(set.songs.map((s) => s.title).sort()).toEqual(['Апам', 'Жол'])
    await localApi(`songs/${ids[0]}/`, { method: 'DELETE' })
    expect((await localApi(`my/setlists/${set.id}/`)).songs).toHaveLength(1)
  })
  it('резервная копия туда и обратно', async () => {
    await localApi('songs/', { method: 'POST', body: { title: 'Своя', raw: '[Am]ля' } })
    const dump = exportData()
    localStorage.clear()
    const r = await localApi('my/import/', { method: 'POST', body: { export: dump } })
    expect([r.created, r.statuses]).toEqual([1, 1])
    expect((await localApi('my/songs/'))[0].song.title).toBe('Своя')
  })
  it('копия: новые номера своих песен (для переноса настроек)', async () => {
    const bad = await localApi('songs/', { method: 'POST', body: { title: 'Без аккордов', raw: '[Am]ля' } })
    const good = await localApi('songs/', { method: 'POST', body: { title: 'Вторая', raw: '[Dm]ре' } })
    const dump = exportData()
    dump.own_songs.find((x) => x.id === bad.id).text = 'просто слова' // такую восстановление пропустит, номера сдвинутся
    localStorage.clear()
    const r = await localApi('my/import/', { method: 'POST', body: { export: dump } })
    expect(r.ids[bad.id]).toBeUndefined()
    expect(r.ids[good.id]).toBe((await localApi('my/songs/')).find((m) => m.song.title === 'Вторая').song.id)
    expect(r.ids[good.id]).not.toBe(good.id)
  })
  it('песня, убранная из каталога, не ломает «Мои песни» и экспорт', async () => {
    localStorage.setItem('strumlab.local.v1', JSON.stringify({ seq: 100000, songs: [], sets: [], my: [{ id: 999999, song_id: 999999, status: 'learn' }, { id: 1, song_id: (await localApi('songs/?limit=1')).results[0].id, status: 'want' }] }))
    expect((await localApi('my/songs/')).map((m) => m.status)).toEqual(['want'])
    expect(exportData().statuses).toHaveLength(1)
  })
  it('поиск по строчке из песни: в своих песнях и в загруженных текстах', async () => {
    await localApi('songs/', { method: 'POST', body: { title: 'Моя', raw: 'Am       Dm\nАйыкпас оорум ушул' } })
    const cat = (await localApi('songs/?limit=1')).results[0]
    localStorage.setItem('strumlab.texts.v1', JSON.stringify({ [cat.source_url]: '[Am]Кош [Dm]дедиң эле' }))
    const r = (await localApi('songs/?q=' + encodeURIComponent('айыкпас оорум'))).results
    expect(r.map((s) => [s.title, s.by_text])).toEqual([['Моя', true]])
    expect((await localApi('songs/?q=' + encodeURIComponent('кош дедин'))).results.map((s) => s.title)).toEqual([cat.title]) // без «ң» тоже
  })
  it('поиск по строчке не разбирает все тексты заново для каждой песни', async () => {
    const songs = (await localApi('songs/?limit=500')).results
    localStorage.setItem('strumlab.texts.v1', JSON.stringify(Object.fromEntries(songs.filter((x) => x.source_url).map((x) => [x.source_url, '[Am]Сен келчи жаным ай [Dm]түнкү асман\n'.repeat(40)]))))
    const spy = vi.spyOn(JSON, 'parse')
    await localApi('songs/?q=' + encodeURIComponent('жаным ай түнкү'))
    const parses = spy.mock.calls.filter(([a]) => typeof a === 'string' && a.length > 100000).length
    spy.mockRestore()
    expect(parses).toBeLessThanOrEqual(1)
  })
})
