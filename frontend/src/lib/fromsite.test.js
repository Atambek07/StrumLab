import { describe, it, expect } from 'vitest'
import { siteOf, parseSongPage } from './fromsite'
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
})
