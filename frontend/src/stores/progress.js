import { defineStore } from 'pinia'
import { api } from '../lib/api'
import { dayKey, mergePractice } from '../lib/path'

const KEY = 'strumlab.v2'
const today = () => new Date().toLocaleDateString('sv')
const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString('sv')

function readLocal() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) { console.warn('Локальные данные повреждены', e); return {} }
}

// Настройки, где ключ — номер песни: замены аккордов, уровень «Наизусть», свой бой, скорость прокрутки.
const PER_SONG = ['fixes', 'memo', 'strums', 'speeds']
// Настройки из резервной копии + те, что уже на телефоне. Простые значения (тема, нотация) — из копии;
// по песням — склеиваем, при совпадении побеждает телефон. ids — новые номера своих песен (старый → новый):
// своя песня без номера в ids на телефон не вернулась, её настройки не переносим, а песни каталога номер не меняют.
export function mergeSettings(local = {}, backup = {}, ids = {}, firstOwn = 100000) {
  const out = { ...local, ...backup }
  const move = (m) => Object.fromEntries(Object.entries(m || {}).flatMap(([k, v]) => (+k < firstOwn ? [[k, v]] : ids[k] != null ? [[String(ids[k]), v]] : [])))
  for (const k of PER_SONG) if (backup[k] || local[k]) out[k] = { ...move(backup[k]), ...(local[k] || {}) }
  if (backup.voicings || local.voicings) out.voicings = { ...(backup.voicings || {}), ...(local.voicings || {}) }
  return out
}

export const useProgress = defineStore('progress', {
  state: () => {
    const d = readLocal()
    return {
      known: d.known || ['Am', 'C', 'D', 'Dm', 'Em', 'G', 'E7', 'A', 'Fmaj7'],
      road: d.road || ['tune', 'ch5', 'read', 'four'],
      lessons: d.lessons || [],
      best: d.best || {},
      streak: d.streak || { last: '', n: 0 },
      practice: d.practice || {},
      trainerLog: d.trainerLog || [],
      settings: { theme: 'dark', font: 16, h: false, subs: true, weekGoal: 60, ...(d.settings || {}) },
      synced: false,
    }
  },
  actions: {
    touch() {
      if (this.streak.last === today()) return
      this.streak = { last: today(), n: this.streak.last === yesterday() ? this.streak.n + 1 : 1 }
      this.save()
    },
    has(list, id) { return this[list].includes(id) },
    toggle(list, id) {
      const i = this[list].indexOf(id)
      if (i >= 0) this[list].splice(i, 1); else this[list].push(id)
      this.save(list === 'known')
    },
    setBest(pair, n) {
      if (n <= (this.best[pair] || 0)) return false
      this.best[pair] = n; this.save(); return true
    },
    setSetting(k, v) { this.settings[k] = v; this.save() },
    addPractice(sec) {
      if (sec <= 0) return
      const k = dayKey()
      this.practice[k] = Math.min((this.practice[k] || 0) + sec, 86400)
      this.save()
    },
    logTrainer(pair, n) {
      this.trainerLog.push([dayKey(), pair, n])
      if (this.trainerLog.length > 2000) this.trainerLog.splice(0, this.trainerLog.length - 2000)
      this.save()
    },
    // Только добавляет: снятую вручную галочку автоотметка вернёт лишь при новом событии.
    addRoad(ids) {
      const fresh = ids.filter((id) => !this.road.includes(id))
      if (fresh.length) { this.road.push(...fresh); this.save() }
      return fresh
    },
    save(chordsChanged = false) {
      try {
        localStorage.setItem(KEY, JSON.stringify({ known: this.known, road: this.road, lessons: this.lessons, best: this.best, streak: this.streak, settings: this.settings, practice: this.practice, trainerLog: this.trainerLog }))
      } catch (e) { console.warn('Не сохранилось локально', e) }
      if (this.synced) this.pushLater(chordsChanged)
    },
    pushLater(chordsChanged) {
      clearTimeout(this._t)
      this._chords = this._chords || chordsChanged
      this._t = setTimeout(async () => {
        try {
          await api('my/progress/', { method: 'PATCH', body: { road: this.road, lessons: this.lessons, best: this.best, settings: this.settings, practice: this.practice, trainer_log: this.trainerLog } })
          if (this._chords) await api('my/chords/', { method: 'PUT', body: { chords: this.known } })
          this._chords = false
        } catch (e) { console.warn('Прогресс не отправился на сервер, останется локально', e) }
      }, 800)
    },
    // После входа: объединяем локальное с серверным, чтобы ничего не потерять.
    async syncFromServer() {
      try {
        const [p, k] = await Promise.all([api('my/progress/'), api('my/chords/')])
        const union = (a, b) => [...new Set([...(a || []), ...(b || [])])]
        this.road = union(this.road, p.road)
        this.lessons = union(this.lessons, p.lessons)
        for (const [pair, n] of Object.entries(p.best || {})) this.best[pair] = Math.max(n, this.best[pair] || 0)
        if (k.chords.length) this.known = union(this.known, k.chords)
        this.settings = { ...this.settings, ...(p.settings || {}) }
        this.practice = mergePractice(this.practice, p.practice)
        const seen = new Set(this.trainerLog.map((r) => r.join('|')))
        for (const r of p.trainer_log || []) if (!seen.has(r.join('|'))) this.trainerLog.push(r)
        this.trainerLog.sort((a, b) => a[0].localeCompare(b[0]))
        this.streak = { last: today(), n: Math.max(p.streak_days || 1, this.streak.n) }
        this.synced = true
        // Отправляем обратно, только если локально было что-то, чего нет на сервере.
        const same = (x, y) => JSON.stringify(x) === JSON.stringify(y)
        const serverSame = same(this.road, p.road || []) && same(this.lessons, p.lessons || []) && same(this.best, p.best || {})
          && same(this.settings, p.settings) && same(this.practice, p.practice || {}) && same(this.trainerLog, p.trainer_log || [])
        const chordsSame = same([...this.known].sort(), [...k.chords].sort())
        if (serverSame && chordsSame) this.synced = false
        this.save(!chordsSame)
        this.synced = true
      } catch (e) { console.warn('Не удалось загрузить прогресс с сервера', e) }
    },
    unsync() { this.synced = false },
    // Восстановление из файла в APK: объединяем с тем, что уже есть на телефоне.
    mergeBackup(prog = {}, known = [], ids = {}) {
      if (prog.settings) this.settings = mergeSettings(this.settings, prog.settings, ids)
      const union = (a, b) => [...new Set([...(a || []), ...(b || [])])]
      this.road = union(this.road, prog.road)
      this.lessons = union(this.lessons, prog.lessons)
      this.known = union(this.known, known.length ? known : prog.known)
      for (const [pair, n] of Object.entries(prog.best || {})) this.best[pair] = Math.max(n, this.best[pair] || 0)
      this.practice = mergePractice(this.practice, prog.practice)
      const seen = new Set(this.trainerLog.map((r) => r.join('|')))
      for (const r of prog.trainerLog || prog.trainer_log || []) if (!seen.has(r.join('|'))) this.trainerLog.push(r)
      this.save()
    },
  },
})
