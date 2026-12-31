// Офлайн-режим APK: те же пути и ответы, что у Django API, но данные на телефоне (localStorage).
// Каталог — из content/catalog.json (manage.py export_catalog). Логика полей — как в backend/songs/models.py.
import catalog from '../content/catalog.json'
import { chordsIn, difficulty, foldSearch, needsBarre, splitSongs, substitute, toChordPro } from './chords'
import { savedText } from './texts'

const KEY = 'strumlab.local.v1'
const FIRST_OWN_ID = 100000 // свои песни не пересекаются с id каталога
const STATUSES = ['want', 'learn', 'know']

function fail(status, data) {
  const e = new Error(typeof data === 'string' ? data : Object.values(data)[0][0])
  e.status = status; e.data = data
  throw e
}
function load() {
  try { return { seq: FIRST_OWN_ID, songs: [], my: [], sets: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch (e) {
    console.warn('Локальные данные повреждены', e)
    return { seq: FIRST_OWN_ID, songs: [], my: [], sets: [] }
  }
}
function store(db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch (e) { fail(507, 'Память телефона заполнена: песня не сохранилась') }
}
const now = () => new Date().toISOString()

function decorate(s, db) {
  const chords = chordsIn(s.text)
  const entry = db.my.find((m) => m.song_id === s.id)
  return { ...s, chords, key: s.key || chords[0] || '', has_barre: needsBarre(chords), barre_free_with_subs: !needsBarre(chords, true),
    difficulty: difficulty(s.text), is_own: s.id >= FIRST_OWN_ID, my_status: entry?.status || null, updated_at: s.updated_at || '' }
}
const allSongs = (db) => [...catalog.songs, ...db.songs]
// Песню могли убрать из каталога в новой версии: такие записи в «Моих» не показываем и не экспортируем, но и не стираем.
const alive = (db) => { const ids = new Set(allSongs(db).map((s) => s.id)); return db.my.filter((m) => ids.has(m.song_id)) }
const getSong = (db, id) => allSongs(db).find((s) => s.id === +id) || fail(404, 'Песня не найдена')
const entryOut = (m, db) => ({ ...m, song: decorate(getSong(db, m.song_id), db) })
const setOut = (set, db) => ({ ...set, songs: set.song_ids.map((id) => allSongs(db).find((s) => s.id === id)).filter(Boolean).map((s) => ({ id: s.id, title: s.title, artist: s.artist, key: s.key })) })
const knownChords = () => { try { return JSON.parse(localStorage.getItem('strumlab.v2') || '{}').known || [] } catch { return [] } }

function songFields(body, partial) {
  const out = {}
  for (const k of ['title', 'artist', 'language', 'capo', 'bpm', 'strum', 'source_url', 'strum_source']) if (body[k] !== undefined) out[k] = body[k]
  if (body.raw != null && body.raw.trim()) out.text = toChordPro(body.raw)
  else if (body.text !== undefined) out.text = body.text
  if (!partial || out.title !== undefined) { if (!(out.title || '').trim()) fail(400, { title: ['Придумай название'] }); out.title = out.title.trim() }
  if (!partial && !chordsIn(out.text || '').length) fail(400, { raw: ['Не нашёл ни одного аккорда. Вставь текст с аккордами над словами или [Am] в строке.'] })
  return out
}
function createOwn(db, fields, status = 'want') {
  const song = { id: db.seq++, title: '', artist: '', language: 'ky', key: '', capo: 0, bpm: null, strum: null, strum_source: 'suggested', text: '', source_url: '', ...fields, updated_at: now() }
  db.songs.push(song)
  db.my.unshift({ id: song.id, song_id: song.id, status, transpose: 0, capo: null, notes: '', difficulty: null, chords_verified: false, strum_verified: false, last_opened: null, updated_at: now() })
  return song
}

function listSongs(db, q) {
  let list = allSongs(db).map((s) => decorate(s, db))
  if (q.get('q')) {
    // Строчку из песни ищем в словах: своих песен и текстов, уже загруженных на телефон. Без аккордов в скобках.
    const t = foldSearch(q.get('q').trim()), words = (s) => foldSearch((savedText(s.source_url) || (s.is_own ? s.text : '')).replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' '))
    list = list.filter((s) => foldSearch(`${s.title} ${s.artist}`).includes(t) || (t.length >= 4 && words(s).includes(t) && (s.by_text = true)))
  }
  if (q.get('lang')) list = list.filter((s) => s.language === q.get('lang'))
  if (q.get('level')) list = list.filter((s) => s.level === q.get('level'))
  if (q.get('popular') === '1') list = list.filter((s) => s.is_popular)
  if (q.get('no_barre') === '1') list = list.filter((s) => s.barre_free_with_subs)
  if (q.get('own') === '1') list = list.filter((s) => s.is_own)
  if (q.get('my_chords') === '1') { const k = knownChords(); list = list.filter((s) => s.chords.every((c) => k.includes(substitute(c)))) }
  return { count: list.length, results: list.sort((a, b) => a.title.localeCompare(b.title, 'ru')) }
}

function importSongs(db, body) {
  if (body.export) return restore(db, body.export)
  if (typeof body.chordpro !== 'string' || !body.chordpro.trim()) fail(400, { chordpro: ['Вставь текст песен'] })
  const parsed = splitSongs(body.chordpro).slice(0, 200)
  const existing = new Set(db.songs.map((s) => s.title + '|' + s.artist))
  const preview = parsed.map((s) => ({ title: s.title, artist: s.artist, chords: s.chords, capo: s.capo ?? null, bpm: s.bpm ?? null,
    error: !s.title ? 'Нет названия: добавь строку {title: …}' : !s.chords.length ? 'Не нашёл аккордов' : existing.has(s.title + '|' + s.artist) ? 'Уже есть в твоих песнях' : '' }))
  if (body.dry_run) return { songs: preview }
  let created = 0
  parsed.forEach((s, i) => {
    if (preview[i].error) return
    createOwn(db, { title: s.title, artist: s.artist, text: s.text, key: s.key || '', capo: s.capo || 0, bpm: s.bpm || null, language: body.language || 'ky' },
      STATUSES.includes(body.status) ? body.status : 'want')
    created++
  })
  return { created, skipped: parsed.length - created, songs: preview }
}
function restore(db, data) {
  if (!data || data.format !== 'strumlab/1') fail(400, { export: ['Это не файл экспорта StrumLab'] })
  const existing = new Map(db.songs.map((s) => [s.title + '|' + s.artist, s.id]))
  const ids = {} // номер своей песни в файле → номер на этом телефоне: настройки по песням (замены, уровни, бой) переносятся по нему
  let created = 0, statuses = 0
  for (const s of data.own_songs || []) {
    if (!s || !s.title) continue
    const was = existing.get(s.title + '|' + (s.artist || ''))
    if (was != null) { if (s.id != null) ids[s.id] = was; continue }
    if (!chordsIn(s.text || '').length) continue
    const song = createOwn(db, { title: s.title, artist: s.artist || '', text: s.text, language: s.language || 'ky', capo: s.capo || 0, bpm: s.bpm || null, strum: s.strum || null, source_url: s.source_url || '', strum_source: s.strum_source || 'suggested' })
    db.my = db.my.filter((m) => m.song_id !== song.id) // статус придёт из statuses ниже
    existing.set(song.title + '|' + song.artist, song.id); created++
    if (s.id != null) ids[s.id] = song.id
  }
  for (const st of data.statuses || []) {
    const song = allSongs(db).find((s) => s.title === st.song__title && s.artist === (st.song__artist || ''))
    if (!song || !STATUSES.includes(st.status)) continue
    const row = db.my.find((m) => m.song_id === song.id)
    const fields = { status: st.status, transpose: st.transpose || 0, capo: st.capo ?? null, notes: st.notes || '', difficulty: st.difficulty ?? null, chords_verified: !!st.chords_verified, strum_verified: !!st.strum_verified, updated_at: now() }
    if (row) Object.assign(row, fields); else db.my.unshift({ id: song.id, song_id: song.id, last_opened: null, ...fields })
    statuses++
  }
  return { created, statuses, known_chords: (data.known_chords || []).length, progress: data.progress || null, ids }
}
export function exportData() {
  const db = load()
  return { format: 'strumlab/1', exported_at: now(), own_songs: db.songs,
    statuses: alive(db).map((m) => { const s = getSong(db, m.song_id); return { song__title: s.title, song__artist: s.artist, status: m.status, transpose: m.transpose, capo: m.capo, notes: m.notes, difficulty: m.difficulty, chords_verified: m.chords_verified, strum_verified: m.strum_verified } }),
    known_chords: knownChords(), progress: JSON.parse(localStorage.getItem('strumlab.v2') || '{}') }
}

// Маршрутизатор: путь и метод как у fetch('/api/' + path).
export async function localApi(path, { method = 'GET', body = {} } = {}) {
  const [p, qs] = path.split('?'), q = new URLSearchParams(qs || ''), parts = p.split('/').filter(Boolean), db = load()
  const save = (out) => { store(db); return out }
  const [a, b, c] = parts
  if (a === 'auth') return b === 'me' ? { user: { id: 0, username: 'Я', local: true } } : fail(400, 'В приложении на телефоне вход не нужен')
  if (a === 'strums') return catalog.strums
  if (a === 'substitutions') return catalog.substitutions
  if (a === 'share' || c === 'share') fail(400, 'Ссылки «поделиться» заработают, когда у приложения появится сервер')
  if (a === 'songs' && !b) {
    if (method === 'GET') return listSongs(db, q)
    return save(decorate(createOwn(db, songFields(body, false)), db))
  }
  if (a === 'songs') {
    const song = getSong(db, b)
    if (method === 'GET') return decorate(song, db)
    if (song.id < FIRST_OWN_ID) fail(403, 'Песню из каталога изменить нельзя')
    if (method === 'DELETE') { db.songs = db.songs.filter((s) => s.id !== song.id); db.my = db.my.filter((m) => m.song_id !== song.id); db.sets.forEach((s) => (s.song_ids = s.song_ids.filter((x) => x !== song.id))); return save(null) }
    Object.assign(song, songFields(body, true), { updated_at: now() })
    return save(decorate(song, db))
  }
  if (a === 'my' && b === 'songs') {
    if (!c && method === 'GET') return alive(db).filter((m) => !q.get('status') || m.status === q.get('status')).map((m) => entryOut(m, db))
    if (!c) {
      const song = getSong(db, body.song_id)
      let row = db.my.find((m) => m.song_id === song.id)
      if (!row) { row = { id: song.id, song_id: song.id, status: 'want', transpose: 0, capo: null, notes: '', difficulty: null, chords_verified: false, strum_verified: false, last_opened: null }; db.my.unshift(row) }
      Object.assign(row, pick(body), { updated_at: now() })
      return save(entryOut(row, db))
    }
    const row = db.my.find((m) => m.id === +c) || fail(404, 'Нет такой песни в «Моих»')
    if (method === 'DELETE') { db.my = db.my.filter((m) => m !== row); return save(null) }
    Object.assign(row, pick(body), { updated_at: now() })
    return save(entryOut(row, db))
  }
  if (a === 'my' && b === 'setlists') {
    if (!c && method === 'GET') return db.sets.map((s) => setOut(s, db))
    if (!c) {
      if (!(body.name || '').trim()) fail(400, { name: ['Назови сет-лист'] })
      const set = { id: Math.max(0, ...db.sets.map((s) => s.id)) + 1, name: body.name.trim(), song_ids: body.song_ids || [], updated_at: now() }
      db.sets.unshift(set)
      return save(setOut(set, db))
    }
    const set = db.sets.find((s) => s.id === +c) || fail(404, 'Сет-лист не найден')
    if (method === 'GET') return setOut(set, db)
    if (method === 'DELETE') { db.sets = db.sets.filter((s) => s !== set); return save(null) }
    if (body.name !== undefined) { if (!body.name.trim()) fail(400, { name: ['Назови сет-лист'] }); set.name = body.name.trim() }
    if (body.song_ids) set.song_ids = body.song_ids
    set.updated_at = now()
    return save(setOut(set, db))
  }
  if (a === 'my' && b === 'import') return save(importSongs(db, body))
  if (a === 'my' && b === 'export') return exportData()
  if (a === 'my' && (b === 'progress' || b === 'chords')) return {} // прогресс и «умею» и так живут на телефоне
  fail(404, 'Нет такого адреса')
}
function pick(body) {
  const out = {}
  for (const k of ['status', 'transpose', 'capo', 'notes', 'difficulty', 'chords_verified', 'strum_verified', 'last_opened']) if (body[k] !== undefined) out[k] = body[k]
  if (out.status && !STATUSES.includes(out.status)) fail(400, { status: ['Неизвестный статус'] })
  if (out.difficulty != null && !(out.difficulty >= 1 && out.difficulty <= 5)) fail(400, { difficulty: ['Оценка от 1 до 5'] })
  return out
}
