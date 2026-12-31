import { afterEach, describe, it, expect, vi } from 'vitest'
import { fetchSong, guessLang, waitFor, matchedAuthors, parseSearch, parseSongPage, rankResults, siteOf } from './fromsite'
import { chordsIn, toChordPro } from './chords'

const AMDM = `<html><body><h1><span itemprop="byArtist">Тест Бэнд</span> - <span itemprop="name">Песня</span>, аккорды</h1>
<pre itemprop="chordsBlock" class="podbor__text">Intro: <div class="podbor__chord" data-chord="Am"><span>Am</span></div> <div class="podbor__chord"><span>Dm</span></div>
<div class="podbor__chord"><span>Am</span></div>        <div class="podbor__chord"><span>E</span></div>
Первая строка куплета
</pre></body></html>`

const MYCH = `<html><body><div class="b-breadcrumbs"><span itemprop="itemListElement"><a><span itemprop="name">T</span></a></span><span itemprop="itemListElement"><a><span itemprop="name">Test Band</span></a></span></div>
<h1 class="b-title b-title--song"> Test Band, My Song </h1>
<div class="w-words__text"><div class="single-line">[Verse]</div><div class="pline"><div class="c-subline"><span class="subline"><span class="b-accord__symbol">C</span>      <span class="b-accord__symbol">G</span></span><span class="subline">First line here</span></div></div><div>&nbsp;</div><div class="single-line">Plain line</div></div></body></html>`

const GS = `<html><head><title>Guitar Songs Club - Султан Садыралиев — Chords — Жамгыр төктү</title></head><body><div class="container"><p><tt>Плеймаркеттен&nbsp;"Песни"
<br>гитаре)
<br>
<br>intro:&nbsp;<a href="" title="&lt;b&gt;Cm&lt;/b&gt;">Cm</a>&nbsp;<a href="">G#</a>
<br>
<br>&nbsp;<a href="">Cm</a>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<a href="">Fm</a><br>Жамгыр&nbsp;төктү,
<br>&nbsp;<a href="">Dm7-5</a>&nbsp;&nbsp;<a href="">(G)</a>
<br>Бет&nbsp;алдымдан
</tt></p></div></body></html>`

describe('fromsite', () => {
  it('accepts only supported hosts over http(s)', () => {
    expect(siteOf('https://amdm.ru/akkordi/x/1/y/')).toBe('amdm.ru')
    expect(siteOf(' https://www.mychords.net/ru/a/1-b.html ')).toBe('mychords.net')
    expect(siteOf('https://evil.com/amdm.ru')).toBeNull()
    expect(siteOf('https://amdm.ru.evil.com/')).toBeNull()
    expect(siteOf('javascript:alert(1)')).toBeNull()
    expect(siteOf('not a url')).toBeNull()
  })

  it('parses amdm.ru: artist, title, chords over lyrics', () => {
    const s = parseSongPage(AMDM, 'amdm.ru')
    expect(s.artist).toBe('Тест Бэнд')
    expect(s.title).toBe('Песня')
    expect(s.text.split('\n')[1]).toBe('Am        E')
    expect(chordsIn(toChordPro(s.text))).toEqual(['Am', 'Dm', 'E'])
  })

  it('parses mychords.net: chord line and lyric line stay separate', () => {
    const s = parseSongPage(MYCH, 'mychords.net')
    expect(s.artist).toBe('Test Band')
    expect(s.title).toBe('My Song')
    expect(s.text).toBe('[Verse]\nC      G\nFirst line here\n\nPlain line')
    expect(chordsIn(toChordPro(s.text))).toEqual(['C', 'G'])
  })

  it('parses guitarsongs.club: <br> lines, no SEO preface, Dm7-5 and (G)', () => {
    expect(siteOf('https://ru2.guitarsongs.club/song/51494')).toBe('guitarsongs.club')
    const s = parseSongPage(GS, 'guitarsongs.club')
    expect([s.artist, s.title]).toEqual(['Султан Садыралиев', 'Жамгыр төктү'])
    expect(s.text).toBe('intro: Cm G#\n\n Cm      Fm\nЖамгыр төктү,\n Dm7-5  (G)\nБет алдымдан')
    expect(chordsIn(toChordPro(s.text))).toEqual(['Cm', 'G#', 'Fm', 'Dm7b5', 'G'])
  })

  it('explains when the page has no chords', () => {
    expect(() => parseSongPage('<html><body>search results</body></html>', 'amdm.ru')).toThrow(/не нашлось аккордов/)
  })

  it('parses search results of both sites', () => {
    const am = `<table><tr><td class="artist_name"><a href="https://amdm.ru/akkordi/kino/" class="artist">Кино</a> — <a href="https://amdm.ru/akkordi/kino/99938/gruppa_krovi/" class="artist">Группа крови</a></td></tr><tr><td class="artist_name"><a href="https://amdm.ru/akkordi/kino/" class="artist">Только артист</a></td></tr></table>`
    expect(parseSearch(am, 'amdm.ru')).toEqual([{ site: 'amdm.ru', artist: 'Кино', title: 'Группа крови', url: 'https://amdm.ru/akkordi/kino/99938/gruppa_krovi/' }])
    const gs = '<div class="well"><a href="/song/51494">Султан Садыралиев — Жамгыр төктү</a></div><a href="/song/1">Без исполнителя</a><a href="/user/2">не песня</a>'
    expect(parseSearch(gs, 'guitarsongs.club')).toEqual([
      { site: 'guitarsongs.club', artist: 'Султан Садыралиев', title: 'Жамгыр төктү', url: 'https://ru2.guitarsongs.club/song/51494' },
      { site: 'guitarsongs.club', artist: '', title: 'Без исполнителя', url: 'https://ru2.guitarsongs.club/song/1' }])
  })

  it('ranks full matches first and alternates sites', () => {
    const a = [{ url: '1', artist: 'Ленинград', title: 'Группа крови' }, { url: '2', artist: 'Кино', title: 'Группа крови' }]
    const b = [{ url: '3', artist: 'Х', title: 'Жамгыр' }]
    expect(rankResults([a, b], 'кино группа').map((r) => r.artist)).toEqual(['Кино', 'Ленинград', 'Х'])
    expect(rankResults([a, b], 'zzz').map((r) => r.artist)).toEqual(['Ленинград', 'Х', 'Кино'])
  })

  it('guesses language by letters', () => {
    expect([guessLang('Жамгыр төктү'), guessLang('Көзімнің'), guessLang('Привет'), guessLang('Hello'), guessLang('123', 'ky')]).toEqual(['ky', 'kk', 'ru', 'en', 'ky'])
  })

  it('picks guitarsongs authors by the start of a name word', () => {
    const h = '<a href="/author/6189">Мирбек Атабеков</a><a href="/author/15811">Чолпон Темирбекова</a>'
    expect(matchedAuthors(h, 'Мирбек')).toEqual(['https://ru2.guitarsongs.club/author/6189'])
    expect(matchedAuthors(h, 'мирбек атабеков жаным')).toEqual(['https://ru2.guitarsongs.club/author/6189'])
    expect(matchedAuthors(h, 'жамгыр')).toEqual([])
  })

  it('drops duplicate links when merging', () => {
    expect(rankResults([[{ url: 'a', artist: '', title: 'x' }], [{ url: 'a', artist: '', title: 'x' }]], 'x')).toHaveLength(1)
  })
})

describe('fromsite 429', () => {
  const page = { ok: true, status: 200, headers: new Headers(), text: async () => AMDM }
  const busy = (after) => ({ ok: false, status: 429, headers: new Headers(after ? { 'Retry-After': after } : {}), text: async () => '' })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('waits on 429 and retries', async () => {
    vi.useFakeTimers()
    const f = vi.fn().mockResolvedValueOnce(busy()).mockResolvedValueOnce(page)
    vi.stubGlobal('fetch', f)
    const got = fetchSong('https://amdm.ru/akkordi/a/1/b/')
    await vi.runAllTimersAsync()
    expect((await got).title).toBe('Песня')
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('gives up with a clear message after several 429', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(busy()))
    const got = fetchSong('https://mychords.net/ru/a/1-b.html').catch((e) => e)
    await vi.runAllTimersAsync()
    const e = await got
    expect(e.status).toBe(429)
    expect(e.message).toMatch(/подождать/)
  })

  it('honours Retry-After up to a minute', () => {
    expect(waitFor('10', 0)).toBe(10000)
    expect(waitFor('600', 0)).toBe(60000)
    expect(waitFor('Wed, 21 Oct 2015 07:28:00 GMT', 1)).toBe(5000)
  })
})
