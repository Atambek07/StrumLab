import { describe, expect, it } from 'vitest'
import { capoFix, chordKind, chordsIn, fingerMoves, fingering, fixChord, fixOptions, isBarre, memoMask, nextChords, parseChordPro, songScheme, showName, substitute, toChordPro, transpose } from './chords'

describe('chords', () => {
  it('transposes like the backend', () => {
    expect(transpose('Am', 2)).toBe('Bm')
    expect(transpose('A#m', 0)).toBe('Bbm')
    expect(transpose('Hm', -2)).toBe('Am')
    expect(transpose('D/F#', 2)).toBe('E/F#')
  })
  it('принимает m7b5 и открытые dim', () => {
    expect(chordsIn('[Dm7b5]a [F#m7b5]b [Ddim]c')).toEqual(['Dm7b5', 'F#m7b5', 'Ddim'])
    expect(isBarre('Dm7b5')).toBe(false)
  })
  it('knows barre and substitutions', () => {
    expect(isBarre('F')).toBe(true)
    expect(isBarre('Fmaj7')).toBe(false)
    expect(substitute('Bm')).toBe('Bm7')
    expect(showName('Bm', true)).toBe('Hm')
    expect(showName('Bb', true)).toBe('Bb')
  })
  it('parses paste into ChordPro', () => {
    expect(toChordPro('Am    Dm\nВечер над горой')).toBe('[Am]Вечер [Dm]над горой')
    expect(toChordPro('Припев:\n[C]Ала-Тоо')).toBe('# Припев\n[C]Ала-Тоо')
    expect(toChordPro('Intro: Am  Dm\nПроигрыш: G C')).toBe('# Intro\n[Am] [Dm]\n# Проигрыш\n[G] [C]')
    expect(toChordPro('Время: вечер')).toBe('Время: вечер')
    expect(chordsIn('[Am]a [G]b [Am]c [Hm]d [Куплет]')).toEqual(['Am', 'G', 'Bm'])
  })
  it('splits lines into chord segments', () => {
    const [line] = parseChordPro('[Am]Вечер опустился [Dm]на горы')
    expect(line.segs.map((s) => [s.chord, s.word, s.rest])).toEqual([[null, '', ''], ['Am', 'Вечер', ' опустился '], ['Dm', 'на', ' горы']])
  })
  it('finds capo without barre', () => {
    expect(capoFix(['F#m', 'D', 'A', 'E'], 0, true)).toBe(2)
    expect(capoFix(['F', 'C'], 0, false)).toBe(3)
  })
})

import { timeline, setVoicings, shapeOf } from './chords'
describe('voicings', () => {
  it('выбранная аппликатура заменяет основную', () => {
    expect(shapeOf('G')).toBe('320003')
    setVoicings({ G: '320033' })
    expect(shapeOf('G')).toBe('320033')
    setVoicings({})
  })
})
describe('timeline', () => {
  it('один шаг на каждый аккорд, подписи и пустые строки пропускает', () => {
    const t = timeline(parseChordPro('# Куплет\n[Am]раз [G]два\n\nбез аккордов\n[C]три'))
    expect(t).toEqual([{ line: 1, seg: 1 }, { line: 1, seg: 2 }, { line: 4, seg: 1 }])
  })
})

import { difficulty, foldSearch, splitSongs } from './chords'
describe('как на сервере', () => {
  it('сложность', () => {
    expect(difficulty('[Am]a [G]b')).toBe(1)
    expect(difficulty('[Am]a [F]b')).toBe(1)
    expect(difficulty('[Am]a [Bm]b [F#m]c')).toBe(4)
    expect(difficulty('[Am] [C] [D] [Em] [G] [A] [E]')).toBe(4)
  })
  it('поиск без кыргызской раскладки', () => expect(foldSearch('Көк Аң Үй')).toBe('кок ан уй'))
  it('поиск без казахской раскладки', () => expect(foldSearch('Көзімнің қарасы Ұл Әке')).toBe('козимнин карасы ул аке'))
  it('несколько песен ChordPro', () => {
    const [a, b] = splitSongs('{title: Первая}\n{artist: Кто-то}\n{capo: 2}\n{soc}\n[Am]Ла-ла [G]ла\n{eoc}\n{title: Вторая}\n{comment: Куплет}\nAm    Dm\nСлова тут')
    expect([a.title, a.artist, a.capo, a.text]).toEqual(['Первая', 'Кто-то', 2, '# Припев\n[Am]Ла-ла [G]ла'])
    expect([b.title, b.text, b.chords]).toEqual(['Вторая', '# Куплет\n[Am]Слова [Dm]тут', ['Am', 'Dm']])
    expect(splitSongs('\nAm  G\nпросто текст')[0].title).toBe('')
  })
  it('аккорды с сайтов: Dm7-5, (G), x2 и | в строке аккордов', () => {
    const raw = 'intro: Cm G# Fm  G\n Cm      Fm\nЖамгыр төктү\n Dm7-5     G           Cm (G)\nБет алдымдан шамал согуп.\n| Am | C+ | x2\nслова'
    expect(toChordPro(raw)).toBe('# intro\n[Cm] [G#] [Fm] [G]\nЖ[Cm]амгыр тө[Fm]ктү\nБ[Dm7b5]ет алдымда[G]н шамал согу[Cm]п. [G]\nсл[Am]ова  [Caug]')
    expect(chordsIn(toChordPro(raw))).toEqual(['Cm', 'G#', 'Fm', 'G', 'Dm7b5', 'Am', 'Caug'])
    expect(toChordPro('Мен (сен) - биз')).toBe('Мен (сен) - биз')
  })
  it('подпись части без двоеточия: intro Am D Am D', () => {
    expect(toChordPro('intro Am D Am D\nПроигрыш Am E\nАй Am\nМен сени сүйөм')).toBe('# intro\n[Am] [D] [Am] [D]\n# Проигрыш\n[Am] [E]\nАй Am\nМен сени сүйөм')
  })
  it('незнакомый аккорд в начале строки не становится подписью', () => {
    expect(toChordPro('Esus E Esus E').startsWith('#')).toBe(false)
    expect(toChordPro('Bridge Am G')).toBe('# Bridge\n[Am] [G]')
  })
  it('подпись в квадратных скобках с сайта: [Вступление]:Bm G', () => {
    expect(toChordPro('[Вступление]:Bm G Em\n[Куплет 1]:\nAm    Dm\nСлова тут\n[Am]Своя строка')).toBe('# Вступление\n[Bm] [G] [Em]\n# Куплет 1\n[Am]Слова [Dm]тут\n[Am]Своя строка')
  })
  it('пальцы как в самоучителях', () => {
    const F = (sh) => fingering(sh).fingers.join('')
    expect([F('x02210'), F('x32010'), F('xx0232'), F('320003'), F('022100'), F('xx0231'), F('x21202'), F('xx3210')]).toEqual(['002310', '032010', '000132', '210003', '023100', '000231', '021304', '003210'])
    expect(fingering('133211')).toEqual({ fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 } })
    expect(fingering('x24432')).toEqual({ fingers: [0, 1, 3, 4, 2, 1], barre: { fret: 2, from: 1, to: 5 } })
    expect(fingering('xx0211')).toEqual({ fingers: [0, 0, 0, 2, 1, 1], barre: { fret: 1, from: 4, to: 5 } })
    expect(fingering('xx0101').barre).toBeNull()
  })
  it('переход Am → Dm и Am → C: что делает каждый палец', () => {
    expect(fingerMoves('x02210', 'xx0231').map((m) => m.finger + m.kind)).toEqual(['1move', '2move', '3move'])
    expect(fingerMoves('x02210', 'x32010').map((m) => m.finger + m.kind)).toEqual(['1stay', '2stay', '3move'])
    expect(fingerMoves('xx0232', 'xx0231').map((m) => m.finger + m.kind)).toEqual(['1move', '2move', '3stay']) // D → Dm: 1-й и 2-й меняются местами
    // Em → Am: форма из 2-го и 3-го пальцев сдвигается на струну к тонким, 1-й палец добавляется
    expect(fingerMoves('022000', 'x02210').map((m) => m.finger + m.kind + (m.to.string - (m.from?.string ?? m.to.string)))).toEqual(['1place0', '2move1', '3move1'])
  })
  it('описание аккорда', () => {
    expect([chordKind('Am').type, chordKind('C').type, chordKind('E7').type, chordKind('Dm7b5').type, chordKind('A#m').type]).toEqual(['минор', 'мажор', 'септаккорд', 'полууменьшённый', 'минор'])
  })
  it('сетка боя: восьмые и шестнадцатые', async () => {
    const { stepsPerBeat, strumCounts } = await import('./chords')
    expect([stepsPerBeat('D-DU-UDU'), stepsPerBeat('D---D--UD-DUDU--'), stepsPerBeat('B-D-D-')]).toEqual([2, 4, 2])
    expect(strumCounts('D---D--UD-DUDU--').slice(0, 5)).toEqual(['1', 'е', 'и', 'а', '2'])
    expect(strumCounts('D---D--UD-DUDU--')).toHaveLength(16)
  })
  it('песня по частям: по подписям и по пустым строкам', async () => {
    const { songParts } = await import('./chords')
    expect(songParts('# Куплет\n[Am]раз [Dm]два\n\n# Припев\n[C]три [G]четыре').map((p) => [p.name, p.chords.join(' ')])).toEqual([['Куплет', 'Am Dm'], ['Припев', 'C G']])
    expect(songParts('[Am]раз\n[Dm]два\n\n[C]три\n\n# Пусто').map((p) => [p.name, p.chords.join(' ')])).toEqual([['Часть 1', 'Am Dm'], ['Часть 2', 'C']])
  })
  it('трудные переходы: баре и переставить все пальцы — труднее, чем «два пальца на месте»', async () => {
    const { hardMoves, moveCost } = await import('./chords')
    expect(moveCost('Am', 'C')).toBeLessThan(moveCost('Am', 'Dm'))
    expect(moveCost('C', 'F')).toBeGreaterThan(moveCost('Am', 'Dm'))
    expect(hardMoves('[Am]а [C]б [Am]в [F]г [C]д').map((m) => m.a + '→' + m.b)[0]).toBe('Am→F')
  })
})

describe('nextChords', () => {
  it('считает песни, которым не хватает одного аккорда', () => {
    const songs = [{ text: '[Am] [C] [G]' }, { text: '[Am] [G] [Bm]' }, { text: '[Am] [Bm] [E]' }, { text: '[Am] [C]' }]
    expect(nextChords(songs, ['Am', 'C', 'G'])).toEqual([{ chord: 'Bm7', songs: 1 }])
    expect(nextChords(songs, ['Am', 'C'])).toEqual([{ chord: 'G', songs: 1 }])
  })
})

describe('nextChords и замены', () => {
  it('знаешь F — песни с F не считаются недоученными', () => {
    expect(nextChords([{ text: '[Am] [F] [C]' }], ['Am', 'C', 'F'])).toEqual([])
  })
})

describe('fixOptions', () => {
  it('предлагает мажор/минор, септ и соседние', () => {
    expect(fixOptions('Am')).toEqual(['A', 'Am7', 'Bbm', 'G#m', 'Bm', 'Gm'])
    expect(fixChord({ Am: 'A' }, 'Am')).toBe('A')
    expect(fixChord(undefined, 'C')).toBe('C')
  })
})

describe('наизусть', () => {
  const SONG = '# Куплет 1\n[Am]Раз [Dm]два\n[G]три [C]четыре\n[Am]раз [Dm]два\n[G]три [C]четыре\n\n# Припев\n[F]ля [G]ля\n[C]ля [Am]ля\n\n# Куплет 2\n[Am]раз [Dm]два\n[G]три [C]четыре\n[Am]раз [Dm]два\n[G]три [C]четыре'
  it('схема: круг найден, одинаковые части склеены', () => {
    const s = songScheme(SONG)
    expect(s).toHaveLength(2)
    expect(s[0]).toMatchObject({ name: 'Куплет', loop: ['Am', 'Dm', 'G', 'C'], times: 2, tail: [], count: 2 })
    expect(s[1]).toMatchObject({ name: 'Припев', loop: ['F', 'G', 'C', 'Am'], times: 1, count: 1 })
  })
  it('схема: неполный последний круг', () => {
    expect(songScheme('[Am] [E] [Am] [E] [Am]')[0]).toMatchObject({ loop: ['Am', 'E'], times: 2, tail: ['Am'] })
  })
  it('уровень 2 прячет повтор части, 3–5 — по строкам', () => {
    const lines = parseChordPro(SONG)
    const m2 = memoMask(lines, 2)
    expect(m2[1]).toBe('all') // первый куплет
    expect(m2[7]).toBe('all') // припев
    expect(m2[11]).toBe('dots') // второй куплет с теми же аккордами
    expect(memoMask(lines, 1).every((x) => x === 'all')).toBe(true)
    expect(memoMask(lines, 3)[1]).toBe('first')
    expect(memoMask(lines, 5)[1]).toBe('none')
  })
})
