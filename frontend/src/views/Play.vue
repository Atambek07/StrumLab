<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import { createBeat } from '../lib/audio'
import { getSong, getStrums } from '../lib/cache'
import { parseChordPro, showName, substitute, timeline, transpose } from '../lib/chords'
import { usePractice } from '../lib/practice'
import { useProgress } from '../stores/progress'
import { useLibrary } from '../stores/library'
import { api } from '../lib/api'

const route = useRoute(), router = useRouter(), p = useProgress()
usePractice()
const song = ref(null), strum = ref(null), error = ref('')
const shift = +route.query.shift || 0, capo = route.query.capo ?? ''
const speed = ref(p.settings.speeds?.[route.params.id] ?? 1.2), running = ref(true)
let speedT = 0
watch(speed, (v) => { clearTimeout(speedT); speedT = setTimeout(() => p.setSetting('speeds', { ...(p.settings.speeds || {}), [route.params.id]: v }), 600) })
const wake = ref(null), wakeOk = ref(false)
const lyr = ref(null), beat = createBeat(), dot = ref(-1)
const strumOn = ref(false), metroOn = ref(false), bpm = ref(null)
const tempo = computed(() => bpm.value ?? (song.value?.bpm || strum.value?.default_bpm || 80))
const setTempo = (d) => (bpm.value = Math.max(40, Math.min(160, tempo.value + d)))
const map = (c) => { const t = transpose(c, shift); return p.settings.subs ? substitute(t) : t }
let raf = 0, last = 0
// По темпу: один аккорд — один такт; elapsed копится только пока не на паузе.
const follow = ref(false), elapsed = ref(0)
const steps = computed(() => (song.value ? timeline(parseChordPro(song.value.text)) : []))
const barSec = computed(() => (60 / tempo.value) * (strum.value?.meter === '3/4' ? 3 : 4))
const active = computed(() => (follow.value ? steps.value[Math.min(Math.floor(elapsed.value / barSec.value), steps.value.length - 1)] : null))
function onLyrics(e) {
  const line = e.target.closest('p[data-i]')
  const k = follow.value && line ? steps.value.findIndex((s) => s.line === +line.dataset.i) : -1
  if (k >= 0) { elapsed.value = k * barSec.value; running.value = true } else running.value = !running.value
}

function tick(t) {
  const el = lyr.value?.$el, dt = Math.min(64, t - last); last = t
  if (el) {
    if (follow.value) {
      if (running.value) elapsed.value += dt / 1000
      if (elapsed.value >= steps.value.length * barSec.value) running.value = false
      const cur = active.value && el.querySelector(`p[data-i="${active.value.line}"]`)
      if (cur) el.scrollTop += (cur.offsetTop - el.clientHeight * 0.32 - el.scrollTop) * 0.12 // плавно догоняем строку
    } else if (running.value) el.scrollTop += speed.value * dt * 0.022
    const mid = el.scrollTop + el.clientHeight * 0.32
    for (const n of el.querySelectorAll('p,.lb')) n.style.opacity = Math.max(0.35, 1 - Math.abs(n.offsetTop + n.offsetHeight / 2 - mid) / (el.clientHeight * 0.55)).toFixed(2)
  }
  raf = requestAnimationFrame(tick)
}
onMounted(async () => {
  try {
    song.value = await getSong(route.params.id)
    if (song.value.strum) strum.value = (await getStrums()).find((s) => s.slug === song.value.strum) || null
  } catch (e) { error.value = e.message }
  await nextTick(); last = performance.now(); raf = requestAnimationFrame(tick)
  try { if ('wakeLock' in navigator) { wake.value = await navigator.wakeLock.request('screen'); wakeOk.value = true } } catch (e) { console.warn('Экран может погаснуть', e) }
})
onBeforeUnmount(() => { cancelAnimationFrame(raf); beat.stop(); wake.value?.release?.() })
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
const sub = computed(() => song.value && `${showName(transpose(song.value.key || '?', shift), p.settings.h)} · капо ${capo}`)
</script>

<template>
  <section class="view play">
    <div class="body">
      <div class="appbar"><button class="ib fill tap" aria-label="Закрыть" @click="router.back()"><Icon name="close" /></button>
        <div class="t"><h1 style="font-size:15px">{{ song?.title }}</h1><div>{{ setlist ? `Сет «${setlist.name}» · ${setIdx + 1} из ${setlist.songs.length}` : sub }}</div></div>
        <span class="pill" :class="{ warn: !wakeOk }" :title="wakeOk ? 'Экран не гаснет во время игры' : 'Браузер не держит экран: увеличь время блокировки в настройках телефона'"><i />{{ wakeOk ? 'Не гаснет' : 'Может погаснуть' }}</span></div>
      <StateBox :loading="!song && !error" :error="error" :retry="reload" />
      <LyricsView v-if="song" ref="lyr" class="scroll" huge :text="song.text" :map="map" :h="p.settings.h" :active="active" @click="onLyrics" />
    </div>
    <div class="playbar">
      <div v-if="setlist" class="r set-nav">
        <button class="pb tap" :disabled="setIdx === 0" aria-label="Предыдущая песня" @click="goSet(setIdx - 1)"><Icon name="back" /></button>
        <button v-if="nextSong" class="pb tap next" @click="goSet(setIdx + 1)">Следующая: {{ nextSong.title }}<Icon name="chev" /></button>
        <span v-else class="pb next" style="background:none">Последняя песня сета</span>
      </div>
      <div class="r"><button class="chip tap" :class="{ on: follow }" :aria-pressed="follow" @click="follow = !follow; elapsed = 0" style="height:32px;padding:0 10px;font-size:12px">По темпу</button>
        <template v-if="follow"><span class="prose" style="flex:1;font-size:12px">1 аккорд = 1 такт · нажми на строку, чтобы перейти</span></template>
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
