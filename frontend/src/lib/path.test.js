import { describe, expect, it } from 'vitest'
import { autoRoad, currentStage, mergePractice, trainerDaily, weekDays, weekSeconds } from './path'

const wed = new Date(2026, 11, 16) // среда, 16 декабря 2026

describe('path', () => {
  it('неделя с понедельника', () => {
    expect(weekDays(wed)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(weekDays(new Date(2026, 11, 20))[0]).toBe('2026-12-14') // воскресенье — та же неделя
    expect(weekSeconds({ '2026-12-13': 999, '2026-12-14': 60, '2026-12-16': 120 }, wed)).toBe(180)
  })
  it('слияние занятий берёт большее за день', () => {
    expect(mergePractice({ a: 10, b: 5 }, { b: 7, c: 1 })).toEqual({ a: 10, b: 7, c: 1 })
  })
  it('автоотметки', () => {
    expect(autoRoad({ known: ['Am', 'Em', 'C', 'G', 'D'], lessons: ['mute', 'tuning'], knowCount: 3 }).sort()).toEqual(['ch5', 'know3', 'mute', 'song1', 'tune'])
    expect(autoRoad({})).toEqual([])
  })
  it('текущий этап', () => {
    const road = [{ items: [['a'], ['b']] }, { items: [['c']] }]
    expect(currentStage(road, ['a'])).toBe(0)
    expect(currentStage(road, ['a', 'b'])).toBe(1)
    expect(currentStage(road, ['a', 'b', 'c'])).toBe(1)
  })
  it('лучший результат пары по дням', () => {
    const log = [['2026-12-15', 'Am-Em', 20], ['2026-12-16', 'Am-Em', 25], ['2026-12-16', 'Am-Em', 31], ['2026-12-16', 'C-G', 40]]
    expect(trainerDaily(log, 'Am-Em', 3, wed)).toEqual([{ day: '2026-12-14', value: 0 }, { day: '2026-12-15', value: 20 }, { day: '2026-12-16', value: 31 }])
  })
})
