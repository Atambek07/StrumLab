import { describe, expect, it } from 'vitest'
import { capoFix, chordsIn, isBarre, parseChordPro, showName, substitute, toChordPro, transpose } from './chords'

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
})
