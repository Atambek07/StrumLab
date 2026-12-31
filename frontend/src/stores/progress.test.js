import { describe, expect, it } from 'vitest'
import { mergeSettings } from './progress'

describe('настройки из резервной копии', () => {
  it('возвращает замены, уровни и бой; номера своих песен переносит; телефон побеждает при совпадении', () => {
    const local = { theme: 'dark', h: false, memo: { 17: 4 } }
    const backup = { theme: 'light', h: true, fixes: { 17: { Am: 'A' }, 100001: { C: 'C7' }, 100005: { D: 'D7' } }, memo: { 17: 2, 100001: 3 }, strums: { 5: 'eight' }, voicings: { F: '133211' } }
    const out = mergeSettings(local, backup, { 100001: 100000 })
    expect(out.theme).toBe('light')
    expect(out.h).toBe(true)
    expect(out.memo).toEqual({ 17: 4, 100000: 3 }) // 17 — уже на телефоне, своя песня — под новым номером
    expect(out.fixes).toEqual({ 17: { Am: 'A' }, 100000: { C: 'C7' } }) // 100005 не вернулась — её замены не переносим
    expect(out.strums).toEqual({ 5: 'eight' })
    expect(out.voicings).toEqual({ F: '133211' })
  })
  it('копия без настроек ничего не ломает', () => {
    expect(mergeSettings({ theme: 'dark' }, {}, {})).toEqual({ theme: 'dark' })
  })
})
