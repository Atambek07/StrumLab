import { beforeEach, describe, expect, it } from 'vitest'
import { backupAge, needsBackup } from './backup'

describe('напоминание о резервной копии', () => {
  beforeEach(() => localStorage.clear())
  it('копии не было — напоминаем, если есть что терять', () => {
    expect(backupAge()).toBeNull()
    expect([needsBackup(true), needsBackup(false)]).toEqual([true, false])
  })
  it('свежая копия — молчим, двухнедельная — напоминаем', () => {
    const now = Date.UTC(2026, 11, 23)
    localStorage.setItem('strumlab.backupAt', String(now - 3 * 864e5))
    expect([backupAge(now), needsBackup(true, now)]).toEqual([3, false])
    localStorage.setItem('strumlab.backupAt', String(now - 14 * 864e5))
    expect(needsBackup(true, now)).toBe(true)
  })
})
