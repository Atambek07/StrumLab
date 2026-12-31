<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import { createBeat } from '../lib/audio'
import { getSong, getStrums } from '../lib/cache'
import { MEMO_LEVELS, parseChordPro, showName, fixChord, substitute, timeline, transpose } from '../lib/chords'
import { usePractice } from '../lib/practice'
import { useProgress } from '../stores/progress'
import { useLibrary } from '../stores/library'
import { api } from '../lib/api'
import { nodWatch, pageKey, volumeKeys } from '../lib/handsfree'
import { toast } from '../lib/toast'
import { startListening, whyText } from '../lib/listen'

const route = useRoute(), router = useRouter(), p = useProgress()
usePractice()
const song = ref(null), strum = ref(null), error = ref('')
const shift = +route.query.shift || 0, capo = route.query.capo ?? ''
const speed = ref(p.settings.speeds?.[route.params.id] ?? 1.2), running = ref(true)
let speedT = 0
watch(speed, (v) => { if (route.params.id === 'web') return; clearTimeout(speedT); speedT = setTimeout(() => p.setSetting('speeds', { ...(p.settings.speeds || {}), [route.params.id]: v }), 600) })
const wake = ref(null), wakeOk = ref(false)
const lyr = ref(null), beat = createBeat(), dot = ref(-1)
const strumOn = ref(false), metroOn = ref(false), bpm = ref(null)
const tempo = computed(() => bpm.value ?? (song.value?.bpm || strum.value?.default_bpm || 80))
const setTempo = (d) => (bpm.value = Math.max(40, Math.min(160, tempo.value + d)))
const map = (c) => { const t = transpose(fixChord(p.settings.fixes?.[route.params.id], c), shift); return p.settings.subs ? substitute(t) : t }
let raf = 0, last = 0, pageTo = null, pos = null, lit = -1
// По темпу: один аккорд — один такт; elapsed копится только пока не на паузе.
const follow = ref(false), elapsed = ref(0)
const steps = computed(() => (song.value ? timeline(parseChordPro(song.value.text)) : []))
const barSec = computed(() => (60 / tempo.value) * (strum.value?.meter === '3/4' ? 3 : 4))
const active = computed(() => (follow.value ? steps.value[Math.min(Math.floor(elapsed.value / barSec.value), steps.value.length - 1)] : null))
// «Наизусть»: уровень песни (сколько аккордов спрятано), подсмотр строки на 2 с и итог в конце песни.
const own = route.params.id !== 'web'
const memo = ref(p.settings.memo?.[route.params.id] || 1), peek = ref(new Set()), peeks = ref(0), finish = ref(null)
let playSec = 0
function setMemo(v) {
  memo.value = v; peeks.value = 0
  if (own) p.setSetting('memo', { ...(p.settings.memo || {}), [route.params.id]: v })
}
function doPeek(i) {
  if (peek.value.has(i)) return
  peeks.value++; peek.value = new Set(peek.value).add(i)
  setTimeout(() => { const n = new Set(peek.value); n.delete(i); peek.value = n }, 2000)
}
// Дошёл до конца песни: без подсказок — уровень выше. Короче 40 с игры не считаем (просто пролистал).
function finished() {
  running.value = false
  stopMic?.(); stopMic = null; listen.value = false
  if (!own || playSec < 40) return
  const sc = score.value, lvl = memo.value
  const clean = peeks.value === 0 && (!sc || sc.all < 8 || sc.ok / sc.all >= 0.8) // слушал — ещё и 80% ударов чистые
  finish.value = { lvl, peeks: peeks.value, low: !clean && peeks.value === 0, score: sc && sc.all ? { ...sc, worst: worst.value } : null, up: clean && lvl < 5 ? lvl + 1 : 0, down: !clean && peeks.value >= 6 && lvl > 1 ? lvl - 1 : 0 }
  if (finish.value.up && lvl > 1) setMemo(finish.value.up) // на 1-м уровне ничего не спрятано: повышаем только по кнопке
}
// «Слушать меня» в режиме игры: аккорды идут по темпу (1 аккорд = 1 такт), телефон молчит и слушает гитару.
const listen = ref(false), micBusy = ref(false), score = ref(null)
let stopMic = null, lastHit = 0
const lines = computed(() => (song.value ? parseChordPro(song.value.text) : []))
const chordAt = (k) => { const st = steps.value[k]; return st ? map(lines.value[st.line].segs[st.seg].chord) : '' }
const stepNow = () => Math.min(Math.floor(elapsed.value / barSec.value), steps.value.length - 1)
function chordBefore() { const k0 = stepNow(), c = chordAt(k0); for (let k = k0 - 1; k >= 0; k--) if (chordAt(k) !== c) return chordAt(k); return '' }
// Следующий аккорд, отличный от текущего: на него подсветка переходит, как только микрофон его услышит.
function nextStep() { const k0 = stepNow(), c = chordAt(k0); for (let k = k0 + 1; k < steps.value.length; k++) if (chordAt(k) !== c) return k; return -1 }
const worst = computed(() => Object.entries(score.value?.bad || {}).sort((a, b) => b[1] - a[1]).slice(0, 3))
async function setListen(on) {
  stopMic?.(); stopMic = null; listen.value = false
  if (!on) return
  micBusy.value = true
  try {
    strumOn.value = false; metroOn.value = false; syncBeat() // звук телефона микрофон принял бы за гитару
    score.value = { ok: 0, all: 0, bad: {} }
    const stop = await startListening({ chord: () => chordAt(stepNow()), prev: chordBefore, candidates: () => (song.value?.chords || []).map(map), onResult: (r, heard) => {
      if (!r || !running.value) return
      lastHit = performance.now()
      const nx = nextStep()
      // Сменил аккорд раньше подсветки — значит, так в песне: идём за тобой, это не ошибка.
      if (!r.clean && nx >= 0 && r.played === chordAt(nx)) { elapsed.value = nx * barSec.value; score.value.all++; score.value.ok++; return }
      score.value.all++
      if (r.clean) { score.value.ok++; return }
      const key = whyText(r, heard, (c) => showName(c, p.settings.h))
      score.value.bad[key] = (score.value.bad[key] || 0) + 1
    } })
    if (!alive) return stop() // ушли с экрана, пока телефон спрашивал разрешение
    stopMic = stop; listen.value = true
    follow.value = true; again()
    lastHit = performance.now()
    toast('Играй сам: подсветка идёт за твоей гитарой')
  } catch (e) { toast(e.message) } finally { micBusy.value = false }
}
function again() {
  finish.value = null; peeks.value = 0; if (listen.value) score.value = { ok: 0, all: 0, bad: {} }; playSec = 0; elapsed.value = 0; pos = 0; pageTo = null
  if (lyr.value?.$el) lyr.value.$el.scrollTop = 0
  running.value = true
}
function onLyrics(e) {
  const line = e.target.closest('p[data-i]')
  if (memo.value > 1 && line) return doPeek(+line.dataset.i) // забыл — нажми на строку
  const k = follow.value && line ? steps.value.findIndex((s) => s.line === +line.dataset.i) : -1
  if (k >= 0) { elapsed.value = k * barSec.value; running.value = true } else running.value = !running.value
}

function tick(t) {
  const el = lyr.value?.$el, dt = Math.min(250, t - last); last = t // на медленном телефоне кадры редкие: время не теряем, но и не прыгаем после сворачивания
  if (el) {
    // Позицию копим с дробной частью: телефон округляет scrollTop до пикселя, и шаг меньше пикселя за кадр терялся — скорость «не менялась».
    if (pos == null || Math.abs(el.scrollTop - pos) > 3) pos = el.scrollTop // прокрутили пальцем — продолжаем оттуда
    const max = el.scrollHeight - el.clientHeight
    if (running.value) playSec += dt / 1000
    if (follow.value) {
      if (running.value && !listen.value) elapsed.value += dt / 1000 // слушаем — подсветку двигает звук гитары, а не таймер
      if (running.value && !listen.value && elapsed.value >= steps.value.length * barSec.value) finished()
      if (running.value && listen.value && stepNow() === steps.value.length - 1 && t - lastHit > 4000) finished() // последний аккорд отзвучал
      const cur = active.value && el.querySelector(`p[data-i="${active.value.line}"]`)
      if (cur) pos += (cur.offsetTop - el.clientHeight * 0.32 - pos) * 0.12 // плавно догоняем строку
    } else if (pageTo != null) {
      pos += (pageTo - pos) * 0.2 // листание педалью/кивком: плавно, поверх автопрокрутки
      if (Math.abs(pageTo - pos) < 1) pageTo = null
    } else if (running.value) pos += speed.value * dt * 0.022
    pos = Math.max(0, Math.min(max, pos))
    el.scrollTop = pos
    if (!follow.value && running.value && max > 0 && pos >= max - 1 && pageTo == null) finished()
    const mid = el.scrollTop + el.clientHeight * 0.32
    if (Math.abs(mid - lit) > 3) lit = mid; else { raf = requestAnimationFrame(tick); return } // яркость строк — только когда текст сдвинулся
    for (const n of el.querySelectorAll('p,.lb')) n.style.opacity = Math.max(0.35, 1 - Math.abs(n.offsetTop + n.offsetHeight / 2 - mid) / (el.clientHeight * 0.55)).toFixed(2)
  }
  raf = requestAnimationFrame(tick)
}
onMounted(async () => {
  try {
    song.value = await getSong(route.params.id)
    const slug = p.settings.strums?.[route.params.id] || song.value.strum // свой выбор боя со страницы песни
    if (slug) strum.value = (await getStrums()).find((s) => s.slug === slug) || null
  } catch (e) { error.value = e.message }
  await nextTick(); last = performance.now(); raf = requestAnimationFrame(tick)
  await grabWake()
})
// Телефон сам снимает запрет гаснуть, когда приложение свернули: при возвращении просим снова, значок — по факту.
async function grabWake() {
  if (!('wakeLock' in navigator) || document.hidden || !alive) return
  try {
    const w = await navigator.wakeLock.request('screen')
    if (!alive) return w.release()
    wake.value = w; wakeOk.value = true
    w.addEventListener('release', () => { if (wake.value === w) wakeOk.value = false })
  } catch (e) { wakeOk.value = false; console.warn('Экран может погаснуть', e) }
}
const onVisible = () => { if (!document.hidden && !wakeOk.value) grabWake() }
document.addEventListener('visibilitychange', onVisible)
onBeforeUnmount(() => { alive = false; document.removeEventListener('visibilitychange', onVisible); stopMic?.(); cancelAnimationFrame(raf); beat.stop(); wake.value?.release?.(); window.removeEventListener('keydown', onKey); stopVol?.(); stopNod?.() })
const fontStep = () => p.setSetting('font', p.settings.font >= 22 ? 16 : p.settings.font + 3)
// Один движок на бой и метроном: два ритма не накладываются, темп общий.
function syncBeat() {
  if (!strumOn.value && !metroOn.value) { beat.stop(); dot.value = -1; return }
  if (beat.state.on) return // get() читается на каждом шаге — новые флаги подхватятся сами
  const rest = () => '-'.repeat(strum.value?.meter === '3/4' ? 6 : 8)
  beat.start(() => ({ pattern: strumOn.value && strum.value ? strum.value.steps : rest(), bpm: tempo.value, metronome: metroOn.value,
    chords: song.value.chords.slice(0, 4).map(map), onStep: (i) => (dot.value = strumOn.value ? i : -1) }))
}
const toggleBeat = () => { strumOn.value = !strumOn.value; syncBeat() }
const toggleMetro = () => { metroOn.value = !metroOn.value; syncBeat() }
// Сет-лист: ?set=id&i=номер — песни подряд с кнопкой «Следующая».
const lib = useLibrary()
const setId = route.query.set, setIdx = +route.query.i || 0, setlist = ref(null)
if (setId) api(`my/setlists/${setId}/`).then((s) => (setlist.value = s)).catch((e) => console.warn('Сет не загрузился', e))
const nextSong = computed(() => setlist.value?.songs[setIdx + 1] || null)
function goSet(i) {
  const s = setlist.value.songs[i], e = lib.entry(s.id)
  router.replace({ path: `/song/${s.id}/play`, query: { set: setId, i, shift: e?.transpose || 0, capo: e?.capo ?? 0 } })
}
const reload = () => location.reload()

// Без рук: педаль/клавиатура всегда, «Пульт» — кнопки громкости и пульт для селфи, «Кивок» — фронтальная камера.
const flash = ref('')
let flashT = 0
function page(dir) {
  const el = lyr.value?.$el
  if (!el) return
  if (follow.value) {
    const cur = active.value?.line ?? -1, list = steps.value
    const k = dir === 'next' ? list.findIndex((s) => s.line > cur) : list.findLastIndex((s) => s.line < cur)
    const first = k < 0 ? -1 : list.findIndex((s) => s.line === list[k].line)
    if (first >= 0) { elapsed.value = first * barSec.value; running.value = true }
  } else {
    const end = el.scrollTop + el.clientHeight >= el.scrollHeight - 4
    if (dir === 'next' && end && nextSong.value) return goSet(setIdx + 1)
    pageTo = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, el.scrollTop + (dir === 'next' ? 0.6 : -0.6) * el.clientHeight))
  }
  flash.value = dir === 'next' ? 'Дальше' : 'Назад'; clearTimeout(flashT); flashT = setTimeout(() => (flash.value = ''), 700)
}
function onKey(e) {
  if (e.target.closest?.('input,textarea,select')) return
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button,a,[role=switch]')) return // клавиатура нажимает кнопку, а не листает
  const dir = pageKey(e.key)
  if (dir) { e.preventDefault(); page(dir) }
}
window.addEventListener('keydown', onKey)
const remote = ref(!!p.settings.remote), nod = ref(false), nodBusy = ref(false), cam = ref(null)
let stopVol = null, stopNod = null, alive = true, volSeq = 0
async function setRemote(on) {
  const my = ++volSeq
  stopVol?.(); stopVol = null; remote.value = on; p.setSetting('remote', on)
  let stop = null
  try { stop = await volumeKeys(on, page) } catch (e) { remote.value = false; toast('Пульт не подключился: ' + e.message); return }
  if (!alive || my !== volSeq) return stop() // экран закрыли или переключили, пока включался: отпускаем громкость
  stopVol = stop
  if (on) toast('Кнопки громкости и пульт для селфи листают песню')
}
async function setNod(on) {
  stopNod?.(); stopNod = null; nod.value = false
  if (!on) return
  nodBusy.value = true
  try {
    nod.value = true
    const stop = await nodWatch(() => page('next'), cam.value)
    if (!alive) return stop() // ушли с экрана, пока камера включалась
    stopNod = stop; toast('Кивни — пролистаю дальше. Телефон на подставке, лицо в кадре.') } catch (e) { nod.value = false; toast(e.message) } finally { nodBusy.value = false }
}
if (remote.value) setRemote(true)
const sub = computed(() => song.value && showName(transpose(song.value.key || "?", shift), p.settings.h) + (+capo ? ` · капо ${capo}` : ""))
</script>

<template>
  <section class="view play">
    <div class="body">
      <div class="appbar"><button class="ib fill tap" aria-label="Закрыть" @click="router.back()"><Icon name="close" /></button>
        <div class="t"><h1 style="font-size:15px">{{ song?.title }}</h1><div>{{ setlist ? `Сет «${setlist.name}» · ${setIdx + 1} из ${setlist.songs.length}` : sub }}</div></div>
        <span v-if="flash" class="pill flash">{{ flash }}</span>
        <span class="pill" :class="{ warn: !wakeOk }" :title="wakeOk ? 'Экран не гаснет во время игры' : 'Браузер не держит экран: увеличь время блокировки в настройках телефона'"><i />{{ wakeOk ? 'Не гаснет' : 'Может погаснуть' }}</span></div>
      <StateBox :loading="!song && !error" :error="error" :retry="reload" />
      <LyricsView v-if="song" ref="lyr" class="scroll" huge :text="song.text" :map="map" :h="p.settings.h" :active="active" :memo="memo" :peek="peek" @click="onLyrics" />
      <div v-if="finish" class="finish" role="dialog" aria-label="Итог песни">
        <h2>{{ finish.up && finish.lvl > 1 ? `Без подсказок! Уровень ${finish.up} из 5` : finish.up ? 'Сыграл до конца' : finish.peeks ? `Подсмотрел ${finish.peeks} раз` : finish.low ? 'Без подсказок, но много грязных ударов' : 'Готово: уровень 5 из 5' }}</h2>
        <p v-if="finish.up && finish.lvl > 1">Дальше: {{ MEMO_LEVELS[finish.up - 1].toLowerCase() }}. Так ты каждый раз запоминаешь чуть больше.</p>
        <p v-else-if="finish.up">Сейчас видны все аккорды. Попробуй, когда часть спрятана: на повторах будут точки, а если забудешь — нажми на строку.</p>
        <p v-else-if="finish.peeks">Сыграй ещё раз без подсказок, и уровень вырастет.{{ finish.down ? ' Если трудно, верни уровень пониже.' : '' }}</p>
        <p v-else-if="finish.low">Уровень вырастет, когда чистых ударов будет 80% и больше. Ниже — что мешает.</p>
        <p v-else>Ты играешь эту песню без аккордов — она в «Моём репертуаре».</p>
        <div v-if="finish.score">
          <p><b>Чисто {{ finish.score.ok }} из {{ finish.score.all }} ударов ({{ Math.round((finish.score.ok / finish.score.all) * 100) }}%)</b></p>
          <ul v-if="finish.score.worst.length"><li v-for="[k, n] in finish.score.worst" :key="k">{{ k }} ×{{ n }}</li></ul>
        </div>
        <div class="r">
          <button v-if="finish.up && finish.lvl === 1" class="chip on tap" @click="setMemo(2); again()">Уровень 2</button>
          <button v-if="finish.down" class="ghost-btn tap" @click="setMemo(finish.down); again()">Уровень {{ finish.down }}</button>
          <button class="ghost-btn tap" @click="again">Сыграть ещё раз</button>
          <button class="ghost-btn tap" @click="finish = null">Закрыть</button>
        </div>
      </div>
    </div>
    <div class="playbar">
      <div v-if="setlist" class="r set-nav">
        <button class="pb tap" :disabled="setIdx === 0" aria-label="Предыдущая песня" @click="goSet(setIdx - 1)"><Icon name="back" /></button>
        <button v-if="nextSong" class="pb tap next" @click="goSet(setIdx + 1)">Следующая: {{ nextSong.title }}<Icon name="chev" /></button>
        <span v-else class="pb next" style="background:none">Последняя песня сета</span>
      </div>
      <div class="r"><span style="font-size:12px;color:var(--mute)">Без рук</span>
        <button class="chip tap" :class="{ on: remote }" :aria-pressed="remote" style="height:32px;padding:0 10px;font-size:12px" @click="setRemote(!remote)">Пульт</button>
        <button class="chip tap" :class="{ on: nod }" :aria-pressed="nod" :disabled="nodBusy" style="height:32px;padding:0 10px;font-size:12px" @click="setNod(!nod)">Кивок</button>
        <video v-show="nod" ref="cam" class="cam" muted playsinline aria-label="Камера для кивка" />
        <span class="prose" style="flex:1;font-size:11px;line-height:1.25">{{ nod ? 'держи лицо в кадре' : 'педаль Bluetooth работает всегда' }}</span></div>
      <div class="r memo-row"><span style="font-size:12px;color:var(--mute)">Наизусть</span>
        <button v-for="k in 5" :key="k" class="chip tap" :class="{ on: memo === k }" :aria-pressed="memo === k" :aria-label="`Уровень ${k}: ${MEMO_LEVELS[k - 1]}`" @click="setMemo(k)">{{ k }}</button>
        <span class="prose" style="flex:1;font-size:11px;line-height:1.25">{{ memo > 1 ? 'забыл — нажми на строку' : MEMO_LEVELS[0].toLowerCase() }}</span></div>
      <div class="r"><button class="chip tap" :class="{ on: follow }" :aria-pressed="follow" @click="follow = !follow; elapsed = 0; if (!follow) setListen(false)" style="height:32px;padding:0 10px;font-size:12px">По темпу</button>
        <button class="chip tap" :class="{ on: listen }" :aria-pressed="listen" :disabled="micBusy" style="height:32px;padding:0 10px;font-size:12px" @click="setListen(!listen)">{{ micBusy ? '…' : 'Слушать меня' }}</button>
        <b v-if="listen && score?.all" style="font-size:12px" role="status">{{ Math.round((score.ok / score.all) * 100) }}%</b>
        <template v-if="follow"><span class="prose" style="flex:1;font-size:12px">{{ listen ? 'иду за твоей гитарой' : '1 аккорд = 1 такт' }}{{ memo > 1 ? '' : ' · нажми на строку, чтобы перейти' }}</span></template>
        <template v-else><span style="font-size:12px;color:var(--mute)">Скорость</span>
        <input v-model.number="speed" type="range" class="range" min="0" max="3" step="0.1" aria-label="Скорость прокрутки" :style="{ '--p': (speed / 3) * 100 + '%' }" />
        <b style="font:700 14px var(--f-chord);width:40px;text-align:right">{{ speed.toFixed(1) }}×</b></template></div>
      <div class="r">
        <button class="pb tap" aria-label="Размер шрифта" @click="fontStep">Aa</button>
        <button v-if="strum" class="pb tap" :class="{ on: strumOn }" :aria-pressed="strumOn" aria-label="Бой" @click="toggleBeat"><Icon name="strum" /><span class="beatdots"><i v-for="i in strum.steps.length" :key="i" :class="{ on: i - 1 === dot }" /></span></button>
        <span class="tempo-mini"><button class="tap" aria-label="Медленнее" @click="setTempo(-5)">−</button><button class="pb tap" :class="{ on: metroOn }" :aria-pressed="metroOn" aria-label="Метроном" @click="toggleMetro">♩ {{ tempo }}</button><button class="tap" aria-label="Быстрее" @click="setTempo(5)">+</button></span>
        <button class="pb go tap" style="margin-left:auto" :aria-label="running ? 'Пауза' : 'Продолжить'" @click="running = !running"><Icon :name="running ? 'pause' : 'play'" /></button>
      </div>
    </div>
  </section>
</template>
