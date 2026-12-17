// Логика «Пути»: дни, неделя, автоотметки дороги, этап, история тренажёра. Без Vue — легко тестировать.
export const dayKey = (d = new Date()) => d.toLocaleDateString('sv') // ГГГГ-ММ-ДД по местному времени

// Дни текущей недели с понедельника.
export function weekDays(d = new Date()) {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)))
}
export const weekSeconds = (practice, d = new Date()) => weekDays(d).reduce((s, k) => s + (practice[k] || 0), 0)

// С двух устройств: за день берём большее, чтобы не задвоить одно и то же занятие.
export function mergePractice(a = {}, b = {}) {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(v, out[k] || 0)
  return out
}

// Пункты дороги, которые подтверждаются сами: урок пройден, аккорды отмечены, песни в «Умею».
const BY_LESSON = { tune: 'tuning', read: 'diagram', mute: 'mute', capo: 'key', bass: 'bass' }
export function autoRoad({ known = [], lessons = [], knowCount = 0 }) {
  const ids = Object.entries(BY_LESSON).filter(([, l]) => lessons.includes(l)).map(([id]) => id)
  if (['Am', 'Em', 'C', 'G', 'D'].every((c) => known.includes(c))) ids.push('ch5')
  if (['Fmaj7', 'Bm7', 'B7'].every((c) => known.includes(c))) ids.push('subs')
  if (knowCount >= 1) ids.push('song1')
  if (knowCount >= 3) ids.push('know3')
  return ids
}

export function currentStage(road, done) {
  const i = road.findIndex((st) => st.items.some(([id]) => !done.includes(id)))
  return i < 0 ? road.length - 1 : i
}

// Лучший результат пары за каждый из последних `days` дней (0 — не занимался).
export function trainerDaily(log, pair, days = 14, d = new Date()) {
  const keys = Array.from({ length: days }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - days + 1 + i)))
  const best = {}
  for (const [day, p, n] of log) if (p === pair) best[day] = Math.max(n, best[day] || 0)
  return keys.map((k) => ({ day: k, value: best[k] || 0 }))
}
