<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChordDiagram from '../components/ChordDiagram.vue'
import SongScheme from '../components/SongScheme.vue'
import ChordSheet from '../components/ChordSheet.vue'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import SegControl from '../components/SegControl.vue'
import StrumRow from '../components/StrumRow.vue'
import { api, LOCAL } from '../lib/api'
import { createBeat } from '../lib/audio'
import { getSong, getStrums, peekSong, putSong } from '../lib/cache'
import { findPreview } from '../lib/preview'
import { MEMO_LEVELS, SUBS, capoFix, chordsIn, difficulty, isBarre, needsBarre, showName, fixChord, substitute, toChordPro, transpose } from '../lib/chords'
import { fetchSong, guessLang, siteOf } from '../lib/fromsite'
import { canLoad, loadText, withText } from '../lib/texts'
import { toast } from '../lib/toast'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

const route = useRoute(), router = useRouter(), auth = useAuth(), lib = useLibrary(), p = useProgress()
const song = ref(null), error = ref(''), strum = ref(null), strums = ref([]), loading = ref(true)
const shift = ref(0), capoAdd = ref(0)
const entry = computed(() => song.value && lib.entry(song.value.id))
const beat = createBeat(), step = ref(-1)
const orig = ref(null), origBusy = ref(false), origError = ref('') // отрывок оригинала

async function load() {
  orig.value?.pause(); orig.value = null; origError.value = '' // отрывок прошлой песни не играет поверх новой
  error.value = ''; loading.value = true
  try {
    song.value = route.params.id === 'web' ? await webSong(route.query.url) : await getSong(route.params.id)
    shift.value = entry.value?.transpose || 0
    capoAdd.value = entry.value?.capo != null ? entry.value.capo - song.value.capo : 0
    notes.value = entry.value?.notes || ''
    document.title = `${song.value.title} — StrumLab`
    if (entry.value) lib.update(entry.value.id, { last_opened: new Date().toISOString() }).catch((e) => console.warn('Не отметил открытие', e))
    strums.value = await getStrums()
    const slug = p.settings.strums?.[song.value.id] || song.value.strum // свой выбор боя важнее предложенного
    strum.value = strums.value.find((s) => s.slug === slug) || null
  } catch (e) { error.value = e.status === 404 ? 'Песня не найдена' : e.message } finally { loading.value = false }
}
// Песня из поиска по сайтам: показываем сразу, в «Мои» сохраняется, когда выбираешь статус.
async function webSong(url) {
  const kept = peekSong('web')
  if (kept?.source_url === url) return kept
  const s = await fetchSong(url || ''), text = toChordPro(s.text), chords = chordsIn(text)
  const out = { id: 'web', web: true, full: true, title: s.title || 'Без названия', artist: s.artist, text, chords, key: chords[0] || '', capo: 0, bpm: null,
    strum: 'six', strum_source: 'suggested', language: guessLang(s.text), source_url: s.source_url, is_own: false, has_barre: needsBarre(chords), difficulty: difficulty(text) }
  putSong('web', out)
  return out
}
load()

const map = (c) => { const t = transpose(fixChord(p.settings.fixes?.[song.value?.id], c), shift.value); return p.settings.subs ? substitute(t) : t }
const shown = computed(() => [...new Set((song.value?.chords || []).map(map))])
// Карточка аккорда открывается через ?chord= — системная «назад» её закрывает, а не уходит со страницы.
const sheet = computed(() => route.query.chord || '')
const openChord = (c) => router.push({ query: { ...route.query, chord: c } })
// Замена неправильного аккорда: показанный (с тоном и заменой баре) → исходный в песне; храним в исходной тональности.
const fixes = computed(() => p.settings.fixes?.[song.value?.id] || {})
function fixSheet(to) {
  const from = (song.value.chords || []).filter((c) => map(c) === sheet.value)
  if (!from.length) return
  const next = { ...fixes.value }, raw = transpose(to, -shift.value)
  for (const c of from) { if (c === raw) delete next[c]; else next[c] = raw } // c — аккорд из каталога: замена всегда от исходного
  p.setSetting('fixes', { ...(p.settings.fixes || {}), [song.value.id]: next })
  router.replace({ query: { ...route.query, chord: map(raw) } })
  toast(`${sheet.value} → ${map(raw)} во всей песне`)
}
function resetFixes() {
  const all = { ...(p.settings.fixes || {}) }; delete all[song.value.id]; p.setSetting('fixes', all)
}
// Следующий аккорд для перехода — тот, на который в этой песне чаще всего переходят с выбранного.
const nextOf = (c) => {
  const seq = [...(song.value?.text || '').matchAll(/\[([^\]]+)\]/g)].map((m) => map(m[1].trim())), n = {}
  seq.forEach((x, i) => { if (x === c && seq[i + 1] && seq[i + 1] !== c) n[seq[i + 1]] = (n[seq[i + 1]] || 0) + 1 })
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || shown.value.find((x) => x !== c) || ''
}
const barre = computed(() => shown.value.filter(isBarre))
const memoLevel = computed(() => p.settings.memo?.[song.value?.id] || 1)
const subbed = computed(() => (p.settings.subs ? (song.value?.chords || []).map((c) => transpose(c, shift.value)).filter((c) => SUBS[c]) : []))
const fix = computed(() => (barre.value.length ? capoFix(song.value.chords, shift.value, p.settings.subs) : 0))
const capo = computed(() => (song.value?.capo || 0) + capoAdd.value)

// Сверка с оригиналом (отрывок Deezer): оригинал звучит на orig_shift полутонов выше записанных аккордов.
const origDelta = computed(() => (song.value?.orig_shift == null ? 0 : song.value.orig_shift - shift.value - capoAdd.value))
const semis = (n) => { const a = Math.abs(n); return a === 1 ? 'полтона' : a === 2 ? 'тон' : a % 2 === 0 ? `${a / 2} тона` : `${a} полутона` }
function asOriginal() {
  const want = song.value.orig_shift
  if (want - shift.value >= 0 && want - shift.value <= 7) capoAdd.value = want - shift.value // те же аккорды, только капо
  else { shift.value = want; capoAdd.value = 0 }
  toast(capoAdd.value ? `Капо на ${capo.value} лад — звучит как в записи` : 'Тон как в записи')
}

function hint() {
  const k = fix.value // fix пересчитается после сдвига тона
  if (k > 0) { shift.value -= k; capoAdd.value += k; toast(`Капо на ${capo.value} лад — баре нет`) }
  else if (!barre.value.length && subbed.value.length) p.setSetting('subs', false)
  else if (!p.settings.subs) p.setSetting('subs', true)
}

// Сдвиг тона и капо запоминаются в «Моих песнях».
let saveT = 0
watch([shift, capoAdd], () => {
  if (!entry.value) return
  clearTimeout(saveT)
  saveT = setTimeout(() => api(`my/songs/${entry.value.id}/`, { method: 'PATCH', body: { transpose: shift.value, capo: capo.value } })
    .then((row) => Object.assign(entry.value, row)).catch((e) => console.warn('Тон не сохранился', e)), 700)
})

const statusOpts = [{ value: 'want', label: 'Хочу' }, { value: 'learn', label: 'Учу' }, { value: 'know', label: 'Умею' }]
async function setStatus(v) {
  if (!auth.user) return router.push('/login')
  if (song.value.web) return saveWeb(v)
  try { await lib.setStatus(song.value.id, v); toast(`«${song.value.title}»: ${{ want: 'хочу выучить', learn: 'учу', know: 'умею' }[v]}`) } catch (e) { toast(e.message) }
}
async function saveWeb(status) {
  const s = song.value
  try {
    const own = await lib.createOwn({ title: s.title, artist: s.artist, raw: s.text, language: s.language, source_url: s.source_url, strum: strum.value?.slug || s.strum, strum_source: 'suggested', capo: capo.value })
    const row = await lib.setStatus(own.id, status)
    if (shift.value) await lib.update(row.id, { transpose: shift.value })
    toast(`«${s.title}» сохранена в «Мои песни»`)
    router.replace(`/song/${own.id}`)
  } catch (e) { toast(e.message) }
}
function toggleBeat() {
  if (beat.state.on) { beat.stop(); step.value = -1; return }
  beat.start(() => ({ pattern: strum.value.steps, bpm: song.value.bpm || strum.value.default_bpm, chords: song.value.chords.slice(0, 4).map(map), onStep: (i) => (step.value = i) }))
}
onBeforeUnmount(() => { beat.stop(); clearTimeout(saveT); clearTimeout(notesT) })
// Моё: заметки, своя оценка, отметки «проверено».
const notes = ref('')
let notesT = 0
watch(notes, (v) => {
  if (!entry.value || v === (entry.value.notes || '')) return
  clearTimeout(notesT)
  notesT = setTimeout(() => lib.update(entry.value.id, { notes: v }).catch((e) => toast('Заметка не сохранилась: ' + e.message)), 800)
})
const patchEntry = (patch) => lib.update(entry.value.id, patch).catch((e) => toast(e.message))
async function removeFromMine() {
  if (!confirm(`Убрать «${song.value.title}» из «Моих песен»? Заметки и тон пропадут.`)) return
  try { await lib.remove(entry.value.id); toast('Убрано из «Моих песен»') } catch (e) { toast(e.message) }
}
// «В сет-лист»: выбор из своих сетов или новый с названием песни.
const setsOpen = ref(false)
async function openSets() {
  setsOpen.value = !setsOpen.value
  if (setsOpen.value && !lib.setsLoaded) await lib.loadSets().catch((e) => toast(e.message))
}
async function addToSet(set) {
  try { await lib.addToSet(set.id, song.value.id); toast(`Добавлено в «${set.name}»`); setsOpen.value = false } catch (e) { toast(e.message) }
}
async function newSet() {
  const name = prompt('Название сет-листа', 'Посиделки')
  if (!name?.trim()) return
  try { await lib.createSet(name.trim(), [song.value.id]); toast(`Создан «${name.trim()}»`); setsOpen.value = false } catch (e) { toast(e.message) }
}
// Поделиться: ссылка открывает только аккорды и бой, без текста песни.
const sharing = ref(false)
async function share() {
  if (!auth.user) return router.push('/login')
  sharing.value = true
  try {
    const { token } = await api(`songs/${song.value.id}/share/`, { method: 'POST' })
    const url = `${location.origin}/s/${token}`
    if (navigator.share) await navigator.share({ title: song.value.title, text: `«${song.value.title}» — аккорды и бой в StrumLab`, url }).catch(() => {})
    else { await navigator.clipboard.writeText(url); toast('Ссылка скопирована: только аккорды и бой') }
  } catch (e) { toast(e.message) } finally { sharing.value = false }
}
const printSong = () => window.print()
// В приложении Android window.print() ничего не делает (WebView не печатает) — там кнопку не показываем.
const canPrint = !window.Capacitor?.isNativePlatform?.()
// Отрывок оригинала: сверить тон и ритм. Играет поверх, не сохраняется.
async function toggleOrig() {
  if (orig.value) { orig.value.pause(); orig.value = null; return }
  origBusy.value = true; origError.value = ''
  try {
    const a = new Audio(await findPreview(song.value.title, song.value.artist))
    a.onended = () => (orig.value = null)
    await a.play(); orig.value = a
  } catch (e) { origError.value = e.message } finally { origBusy.value = false }
}
onBeforeUnmount(() => orig.value?.pause())
const STRUM_SRC = { source: 'из источника', suggested: 'предложен', verified: 'проверено мной' }
// Свой бой для песни: хранится в настройках по id песни (как скорость прокрутки), каталог не меняется.
const myStrum = computed(() => !!song.value && !!p.settings.strums?.[song.value.id])
function pickStrum(slug) {
  if (beat.state.on) { beat.stop(); step.value = -1 }
  strum.value = strums.value.find((s) => s.slug === slug) || null
  if (song.value.web) { song.value.strum = slug; return } // песня с сайта: бой уйдёт вместе с ней при сохранении
  const next = { ...(p.settings.strums || {}) }
  if (!slug || slug === song.value.strum) delete next[song.value.id]; else next[song.value.id] = slug
  p.setSetting('strums', next)
}
// Каталог хранит только аккорды; полный текст сам грузится с сайта-источника и сохраняется на телефоне (lib/texts.js).
const fullSite = computed(() => song.value && !song.value.full && canLoad(song.value) && siteOf(song.value.source_url))
const fetchingFull = ref(false), fullError = ref('')
async function loadFull() {
  fetchingFull.value = true; fullError.value = ''
  try { withText(song.value, await loadText(song.value.source_url)) } catch (e) { fullError.value = e.message } finally { fetchingFull.value = false }
}
watch(fullSite, (site) => { if (site && !fetchingFull.value && !fullError.value) loadFull() }, { immediate: true })
// «Исправить аккорды»: своя копия песни из каталога (с полным текстом, если он загружен) и сразу редактор.
// Статус и заметки переходят на копию, чтобы песня не была в «Моих» дважды.
const myCopy = computed(() => song.value && !song.value.is_own && lib.my.find((m) => m.song.is_own && m.song.title === song.value.title && m.song.artist === song.value.artist)?.song)
const forking = ref(false)
async function fork() {
  const s = song.value
  forking.value = true
  try {
    const own = await lib.createOwn({ title: s.title, artist: s.artist, raw: s.text, language: s.language, source_url: s.source_url, strum: strum.value?.slug || s.strum, strum_source: s.strum_source, capo: capo.value, bpm: s.bpm })
    const old = entry.value, mine = lib.my.find((m) => m.song.id === own.id)
    if (old && mine) { await lib.update(mine.id, { status: old.status, notes: old.notes, transpose: shift.value }); await lib.remove(old.id) }
    toast('Своя версия создана: исправь аккорды и сохрани')
    router.replace(`/song/${own.id}/edit`)
  } catch (e) { toast(e.message) } finally { forking.value = false }
}
const play = () => router.push({ path: `/song/${song.value.id}/play`, query: { shift: shift.value, capo: capo.value } })
</script>

<template>
  <section class="view">
    <div class="body">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button>
        <div class="t"><h1>{{ song?.title || '…' }}</h1><div>{{ song?.artist }}</div></div>
        <button v-if="song && canPrint" class="ib tap" aria-label="Печать или PDF" @click="printSong"><Icon name="print" /></button>
        <button v-if="song && !LOCAL" class="ib tap" aria-label="Поделиться: только аккорды и бой" :disabled="sharing" @click="share"><Icon name="share" /></button></div>
      <StateBox :loading="loading && !song" :error="error" :retry="error === 'Песня не найдена' ? null : load" />
      <template v-if="song">
        <div class="meta">
          <div><small>Тон</small><b class="c">{{ showName(transpose(song.key || '?', shift), p.settings.h) }}</b></div>
          <div><small>Капо</small><b>{{ capo || "нет" }}</b></div>
          <router-link v-if="strum" :to="`/strum/${strum.slug}`" class="tap" style="background:var(--surface);border-radius:12px;padding:8px 6px;text-align:center"><small style="display:block;font-size:11px;color:var(--mute)">Бой</small><b style="font-size:12px">{{ strum.name.toLowerCase() }}</b></router-link>
          <div v-else><small>Бой</small><b style="font-size:12px;font-family:var(--f-ui)">не выбран</b></div>
          <div><small>Темп</small><b>{{ song.bpm || strum?.default_bpm || '—' }}</b></div>
        </div>
        <SegControl :options="statusOpts" :model-value="entry?.status" label="Статус песни" @update:model-value="setStatus" />
        <p v-if="song.web" class="prose">Песня с {{ siteOf(song.source_url) }}. Выбери статус, и она сохранится в «Мои песни».</p>
        <div class="tools">
          <div class="step"><button class="tap" aria-label="На полтона ниже" @click="shift = Math.max(shift - 1, -6)"><span>−</span></button><b>{{ shift > 0 ? '+' : '' }}{{ shift }}</b><button class="tap" aria-label="На полтона выше" @click="shift = Math.min(shift + 1, 6)"><span>+</span></button></div>
          <button class="hint tap" @click="hint">
            <template v-if="barre.length"><b class="w" style="color:var(--warn)">Баре: {{ barre.map((c) => showName(c, p.settings.h)).join(', ') }}.</b> <u v-if="fix > 0">Капо на {{ fix }}</u><span v-if="fix > 0"> уберёт баре</span><span v-else> Попробуй другой тон</span></template>
            <template v-else-if="subbed.length"><b>Без баре.</b> {{ subbed.map((c) => c + ' → ' + SUBS[c]).join(', ') }}. <u>Вернуть</u></template>
            <template v-else><b>Без баре.</b> Все аккорды открытые</template>
          </button>
        </div>
        <p v-if="origDelta" class="orig-hint">В записи песня звучит на {{ semis(origDelta) }} {{ origDelta > 0 ? 'выше' : 'ниже' }}. <button class="linkish tap" @click="asOriginal">Как в оригинале</button></p>
        <p v-if="song.chords_doubt" class="orig-hint warn">Аккорды почти не совпали с записью при проверке — могут быть неточные. Нажми на аккорд, чтобы заменить.</p>
        <div class="cds"><button v-for="c in shown" :key="c" class="plain-btn tap" :aria-label="`${c}: как держать и как переходить`" @click="openChord(c)"><ChordDiagram :name="c" :h="p.settings.h" /></button></div>
        <SongScheme :text="song.text" :map="map" :h="p.settings.h" />
        <p v-if="!song.web" class="prose memo-line">Наизусть: <b>{{ memoLevel }} из 5</b> — {{ MEMO_LEVELS[memoLevel - 1].toLowerCase() }}. {{ memoLevel < 5 ? 'Сыграй в режиме игры без подсказок — уровень вырастет.' : 'Ты играешь её без аккордов.' }}</p>
        <div class="song-links"><router-link :to="{ path: `/song/${song.id}/learn`, query: { shift } }" class="chk-link tap"><Icon name="study" />Учить по частям</router-link>
          <router-link :to="{ path: `/check/${encodeURIComponent(shown[0] || '')}`, query: { list: shown.join(',') } }" class="chk-link tap"><Icon name="sound" />Проверить на слух</router-link>
          <button v-if="!song.is_own" class="chk-link tap" :aria-pressed="!!orig" :disabled="origBusy" @click="toggleOrig"><Icon :name="orig ? 'pause' : 'play'" />{{ origBusy ? 'Ищу…' : orig ? 'Стоп' : 'Оригинал, 30 сек' }}</button></div>
        <p v-if="origError" class="prose" style="color:var(--warn)">{{ origError }}</p>
        <p v-if="Object.keys(fixes).length" class="prose fixed-note">Ты исправил аккорды: {{ Object.entries(fixes).map(([a, b]) => `${a} → ${b}`).join(', ') }}. <button class="linkish tap" @click="resetFixes">Вернуть как было</button></p>
        <label class="strum-pick"><span>Бой</span>
          <select class="inp" :value="strum?.slug || ''" aria-label="Бой для этой песни" @change="pickStrum($event.target.value)">
            <option v-if="!song.strum" value="">Не выбран</option>
            <option v-for="s in strums" :key="s.slug" :value="s.slug">{{ s.name }}</option>
          </select>
          <small>{{ myStrum ? 'мой выбор' : strum ? STRUM_SRC[song.strum_source] : '' }}</small></label>
        <div v-if="strum" class="song-strum"><StrumRow :pattern="strum.steps" :active="step" /><button class="mini tap" :aria-label="beat.state.on ? 'Остановить бой' : 'Послушать бой'" @click="toggleBeat"><Icon :name="beat.state.on ? 'pause' : 'play'" /></button></div>
        <div class="scroll song-scroll">
          <LyricsView :text="song.text" :map="map" :h="p.settings.h" />
          <p v-if="fullSite && fetchingFull" class="prose" role="status">Гружу текст песни с {{ fullSite }}…</p>
          <template v-else-if="fullSite && fullError">
            <p class="prose" role="alert">Текст не загрузился: {{ fullError }} Выше — аккорды по частям.</p>
            <button class="ghost-btn tap" @click="loadFull">Загрузить текст ещё раз</button>
          </template>
          <p v-if="song.is_popular && !song.full && !fullSite" class="prose">У этой песни нет источника с текстом: играй по аккордам выше. Свой текст можно добавить как свою песню.</p>
          <router-link v-if="myCopy" :to="`/song/${myCopy.id}`" class="lrow tap"><span class="m"><b>У тебя есть своя версия</b><small>с твоими исправлениями аккордов</small></span><span class="chev">›</span></router-link>
          <button v-else-if="!song.is_own && !song.web" class="ghost-btn tap" :disabled="forking" style="align-self:flex-start" @click="fork">{{ forking ? '…' : 'Исправить аккорды' }}</button>
          <a v-if="song.source_url" :href="song.source_url" target="_blank" rel="noopener" class="lrow tap"><span class="m"><b>Открыть источник</b><small>{{ song.source_url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] }}</small></span><span class="chev">↗</span></a>
          <div v-if="entry" class="mine">
            <div class="sec-h">Моё</div>
            <div class="fld"><label for="notes">Заметки</label><textarea id="notes" v-model="notes" class="inp notes" placeholder="Где сбиваюсь, какой бой лучше, с кем играть…" /></div>
            <div class="it-row"><span>Сложность для меня</span>
              <div class="stars" role="radiogroup" aria-label="Сложность для меня">
                <button v-for="n in 5" :key="n" class="tap" role="radio" :aria-checked="entry.difficulty === n" :aria-label="n + ' из 5'" :class="{ on: (entry.difficulty || 0) >= n }" @click="patchEntry({ difficulty: entry.difficulty === n ? null : n })">●</button>
              </div></div>
            <small class="prose">По аккордам: {{ song.difficulty }} из 5</small>
            <div class="it-row"><span>Аккорды проверены</span><button class="switch tap" role="switch" :aria-checked="entry.chords_verified" aria-label="Аккорды проверены" @click="patchEntry({ chords_verified: !entry.chords_verified })" /></div>
            <div v-if="strum" class="it-row"><span>Бой проверен<br /><small class="prose">{{ entry.strum_verified ? 'проверено мной' : myStrum ? 'мой выбор' : STRUM_SRC[song.strum_source] }}</small></span><button class="switch tap" role="switch" :aria-checked="entry.strum_verified" aria-label="Бой проверен" @click="patchEntry({ strum_verified: !entry.strum_verified })" /></div>
            <div class="mine-actions">
              <router-link v-if="song.is_own" :to="`/song/${song.id}/edit`" class="ghost-btn tap">Изменить песню</router-link>
              <button class="ghost-btn tap" @click="removeFromMine">Убрать из моих</button>
              <button class="ghost-btn tap" :aria-expanded="setsOpen" @click="openSets">В сет-лист</button>
            </div>
            <div v-if="setsOpen" class="chips" style="flex-wrap:wrap">
              <button v-for="s in lib.sets" :key="s.id" class="chip tap" :class="{ on: s.song_ids.includes(song.id) }" :disabled="s.song_ids.includes(song.id)" @click="addToSet(s)">{{ s.name }}{{ s.song_ids.includes(song.id) ? ' ✓' : '' }}</button>
              <button class="chip tap" @click="newSet">+ Новый</button>
            </div>
          </div>
        </div>
      </template>
    </div>
    <button v-if="song" class="cta tap" @click="play"><Icon name="play" />Играть</button>
    <ChordSheet v-if="song && sheet" :chord="sheet" :chords="shown" :next="route.query.to || nextOf(sheet)" :h="p.settings.h" :fixable="!song.web" @close="router.back()" @fix="fixSheet" />
  </section>
</template>
