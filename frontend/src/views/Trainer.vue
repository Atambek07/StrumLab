<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BarChart from '../components/BarChart.vue'
import ChordDiagram from '../components/ChordDiagram.vue'
import { dayKey, trainerDaily } from '../lib/path'
import Icon from '../components/Icon.vue'
import { click, strum } from '../lib/audio'
import { PAIRS } from '../content/learning'
import { BARRE, OPEN, shapeOf } from '../lib/chords'
import { toast } from '../lib/toast'
import { usePractice } from '../lib/practice'
import { useProgress } from '../stores/progress'

const route = useRoute(), router = useRouter(), p = useProgress()
usePractice()
const pair = computed(() => decodeURIComponent(route.params.pair).split(','))
const key = computed(() => pair.value.join('-'))
const run = ref(false), left = ref(60), n = ref(0), nEl = ref(null)
let timer = 0
// Пункты дороги, которые закрываются рекордом.
const ROAD_GOALS = { 'Am-Em': ['amem', 30], 'C-G': ['cg', 30], 'F-C': ['fc', 20] }

function stop() { clearInterval(timer); run.value = false }
function tap() {
  if (!run.value) {
    run.value = true; n.value = 0; left.value = 60; strum(pair.value[0], { vol: 0.04 })
    timer = setInterval(() => {
      left.value--
      if (left.value <= 10 && left.value > 0) click(0, false)
      if (left.value <= 0) finish()
    }, 1000)
    return
  }
  n.value++
  strum(pair.value[n.value % 2], { vol: 0.04, decay: 0.6 })
  nEl.value?.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.34,1.56,.64,1)' })
}
function finish() {
  stop()
  if (n.value > 0) p.logTrainer(key.value, n.value)
  const rec = p.setBest(key.value, n.value)
  toast(rec ? `Рекорд: ${n.value} смен!` : `${n.value} смен. Рекорд ${p.best[key.value] || 0}`)
  const goal = ROAD_GOALS[key.value]
  if (goal && n.value >= goal[1] && !p.road.includes(goal[0])) p.toggle('road', goal[0])
}
function choose(pr) { stop(); router.replace(`/trainer/${encodeURIComponent(pr.join(','))}`); left.value = 60; n.value = 0 }
// Случайная пара — из аккордов «умею» (если их меньше двух — из простых открытых); своя — любые два.
const ALL = [...Object.keys(OPEN), ...Object.keys(BARRE)]
const pool = computed(() => { const k = p.known.filter((c) => shapeOf(c)); return k.length >= 2 ? k : ['Am', 'C', 'D', 'Dm', 'Em', 'G', 'E', 'A'] })
function randomPair() {
  const a = pool.value, x = a[(Math.random() * a.length) | 0]
  let y = x
  while (y === x) y = a[(Math.random() * a.length) | 0]
  choose([x, y])
}
const custom = ref(false), ca = ref('Am'), cb = ref('Em')
function applyCustom() { if (ca.value !== cb.value) { choose([ca.value, cb.value]); custom.value = false } }
const history = computed(() => trainerDaily(p.trainerLog, key.value, 14).map((x) => {
  const d = new Date(x.day + 'T12:00')
  return { ...x, short: String(d.getDate()), title: d.toLocaleDateString('ru', { day: 'numeric', month: 'long' }), now: x.day === dayKey() }
}))
onBeforeUnmount(stop)
</script>
<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>{{ pair[0] }} ↔ {{ pair[1] }}</h1><div>Смен за минуту · рекорд <b>{{ p.best[key] || 0 }}</b></div></div></div>
      <div class="chips"><button v-for="pr in PAIRS" :key="pr.join()" class="chip tap" :class="{ on: pr.join() === pair.join() }" @click="choose(pr)">{{ pr.join(' ↔ ') }}</button><button class="chip tap" @click="randomPair">Случайная</button><button class="chip tap" :class="{ on: custom }" :aria-pressed="custom" @click="custom = !custom">Своя пара</button></div>
      <div v-if="custom" class="box custom-pair">
        <select v-model="ca" class="inp" aria-label="Первый аккорд"><option v-for="c in ALL" :key="c" :value="c">{{ c }}</option></select>
        <span class="arrow">⇄</span>
        <select v-model="cb" class="inp" aria-label="Второй аккорд"><option v-for="c in ALL" :key="c" :value="c">{{ c }}</option></select>
        <button class="pb go tap" :disabled="ca === cb" @click="applyCustom">Готово</button>
      </div>
      <div class="tr-pair"><ChordDiagram :name="pair[0]" :class="{ on: n % 2 === 0 }" :h="p.settings.h" /><span class="arrow">⇄</span><ChordDiagram :name="pair[1]" :class="{ on: n % 2 === 1 }" :h="p.settings.h" /></div>
      <div class="timer" :class="{ low: run && left <= 10 }">{{ left }}</div>
      <div class="tr-n"><b ref="nEl">{{ n }}</b> смен</div>
      <button class="tap-big tap" :class="{ run }" @click="tap">{{ run ? 'Сменил!' : left < 60 ? 'Ещё раз' : 'Старт' }}</button>
      <p class="prose">Жми кнопку на каждой смене. Норма для песни — 30 смен в минуту.</p>
      <div class="box"><h5>Прогресс {{ pair[0] }} ↔ {{ pair[1] }}<span>лучшее за день, 14 дней</span></h5>
        <BarChart v-if="history.some((x) => x.value)" :items="history" unit="смен" :label="`Лучший результат ${pair[0]} ↔ ${pair[1]} по дням`" />
        <p v-else class="prose">Сыграй минуту — здесь появится график.</p></div>
    </div>
  </section>
</template>
