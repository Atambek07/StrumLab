import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./fromsite', () => ({
  siteOf: (u) => (/^https:\/\/(amdm\.ru|ru2\.guitarsongs\.club)\//.test(u || '') ? 'amdm.ru' : null),
  fetchSong: vi.fn(async () => ({ text: 'Am      Dm\nСлова песни' })),
}))
const { canLoad, loadText, savedCount, savedText, withText } = await import('./texts')
const URL1 = 'https://amdm.ru/akkordi/x/1/y/'

describe('texts', () => {
  beforeEach(() => localStorage.clear())
  it('грузит текст, сохраняет на телефоне и подставляет в песню', async () => {
    expect(savedText(URL1)).toBeNull()
    expect(await loadText(URL1)).toBe('[Am]Слова пе[Dm]сни')
    expect([savedText(URL1), savedCount()]).toEqual(['[Am]Слова пе[Dm]сни', 1])
    const s = withText({ id: 1, text: '# Куплет\n[Am]', chords: ['Am'] }, savedText(URL1))
    expect([s.full, s.chords]).toEqual([true, ['Am', 'Dm']])
  })
  it('только песни каталога с сайта-источника', () => {
    expect(canLoad({ source_url: URL1 })).toBe(true)
    expect(canLoad({ source_url: URL1, is_own: true })).toBe(false)
    expect(canLoad({ source_url: URL1, web: true })).toBe(false)
    expect(canLoad({ source_url: '' })).toBe(false)
  })
  it('память заполнена — понятная ошибка, а не тишина', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })
    await expect(loadText(URL1)).rejects.toThrow(/Память телефона заполнена/)
    set.mockRestore()
  })
  it('старый сохранённый текст разбирается заново при чтении', () => {
    localStorage.setItem('strumlab.texts.v1', JSON.stringify({ [URL1]: '[Припев]:Am G\n[Am]Слова' }))
    expect(savedText(URL1)).toBe('# Припев\n[Am] [G]\n[Am]Слова')
  })
})
