import { describe, expect, it } from 'vitest'
import { pickTrack } from './preview'

describe('pickTrack', () => {
  const list = [
    { title: 'Птичка (Acoustic)', artist: { name: 'Other' }, preview: 'x' },
    { title: 'Птичка', artist: { name: 'HammAli & Navai' }, preview: '' },
    { title: 'Птичка (Acoustic Version)', artist: { name: 'HammAli & Navai' }, preview: 'ok' },
  ]
  it('совпадение по названию и первому исполнителю, только с отрывком', () => {
    expect(pickTrack(list, 'Птичка', 'HammAli & Navai').preview).toBe('ok')
    expect(pickTrack(list, 'Сирень', 'Bakr')).toBeNull()
    expect(pickTrack(list, 'Птичка', '')).toBeNull()
  })
})
