<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import StateBox from '../components/StateBox.vue'
import StrumRow from '../components/StrumRow.vue'
import { createBeat } from '../lib/audio'
import { getSong, getStrums } from '../lib/cache'
import { hardMoves, parseChordPro, showName, songParts, substitute, timeline, transpose } from '../lib/chords'
import { usePractice } from '../lib/practice'
import { useProgress } from '../stores/progress'

// Разучивание по частям: часть играется по кругу, темп начинается с 60% и сам растёт каждые 2 круга.
const route = useRoute(), router = useRouter(), p = useProgress()
usePractice()
const id = route.params.id, shift = +route.query.shift || 0
const song = ref(null), strum = ref(null), error = ref(''), part = ref(0)
const map = (c) => { const t = transpose(c, shift); return p.settings.subs ? substitute(t) : t }
getSong(id).then(async (s) => {
  song.value = s
  const slug = p.settings.strums?.[id] || s.strum || 'six'
  strum.value = (await getStrums()).find((x) => x.slug === slug) || null
}).catch((e) => (error.value = e.message))

const parts = computed(() => (song.value ? songParts(song.value.text) : []))
const cur = computed(() => parts.value[part.value])
const hard = computed(() => (song.value ? hardMoves(song.value.text, map) : []))
const target = computed(() => song.value?.bpm || strum.value?.default_bpm || 80)
const pct = ref(60), auto = ref(true), playing = ref(false), bar = ref(-1), loops = ref(0)
const tempo = computed(() => Math.round((target.value * pct.value) / 100))
const steps = computed(() => (cur.value ? timeline(parseChordPro(cur.value.text)) : []))
const active = computed(() => (bar.value >= 0 ? steps.value[bar.value % Math.max(steps.value.length, 1)] : null))

const beat = createBeat(), dot = ref(-1)
let bars = 0
function toggle() {
  if (beat.state.on) { beat.stop(); playing.value = false; bar.value = -1; dot.value = -1; return }
  bars = 0; loops.value = 0; bar.value = 0
  beat.start(() => ({ pattern: strum.value?.steps || 'D-DU-UDU', bpm: tempo.value, metronome: true, chords: cur.value.chords.map(map),
    onStep: (i) => {
      dot.value = i
      if (i !== 0) return
      bar.value = bars++
      const n = cur.value.chords.length
      if (bars > 1 && (bars - 1) % n === 0) { // закончили круг
        loops.value++
        if (auto.value && loops.value % 2 === 0 && pct.value < 100) pct.value = Math.min(100, pct.value + 5)
      }
    } }))
  playing.value = true
}
watch(part, () => { if (beat.state.on) toggle(); loops.value = 0 })
onBeforeUnmount(() => beat.stop())
const setPct = (d) => (pct.value = Math.max(40, Math.min(120, pct.value + d)))
const openSheet = (a, b) => router.push({ path: `/song/${id}`, query: { chord: a, to: b } })
</script>

<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button>
        <div class="t"><h1>{{ song?.title || '…' }}</h1><div>Учить по частям</div></div></div>
      <StateBox :loading="!song && !error" :error="error" />
      <template v-if="song">
        <div v-if="hard.length" class="lr-hard">
          <b>Трудные переходы этой песни</b>
          <div v-for="h in hard" :key="h.a + h.b" class="lr-move">
            <span>{{ showName(h.a, p.settings.h) }} → {{ showName(h.b, p.settings.h) }}</span>
            <button class="ghost-btn tap" @click="openSheet(h.a, h.b)">Как переставлять</button>
            <router-link class="ghost-btn tap" :to="`/trainer/${encodeURIComponent(h.a + ',' + h.b)}`">Тренажёр</router-link>
          </div>
        </div>
        <div class="chips"><button v-for="(pt, i) in parts" :key="i" class="chip tap" :class="{ on: i === part }" :aria-pressed="i === part" @click="part = i">{{ pt.name }}</button></div>
        <p v-if="!parts.length" class="prose">В песне нет аккордов по строкам.</p>
        <template v-if="cur">
          <div class="lr-tempo">
            <button class="ib fill tap" aria-label="Медленнее" @click="setPct(-5)">−</button>
            <div><b>{{ tempo }}</b><small>{{ pct }}% от {{ target }} уд/мин</small></div>
            <button class="ib fill tap" aria-label="Быстрее" @click="setPct(5)">+</button>
            <button class="chip tap" :class="{ on: auto }" :aria-pressed="auto" @click="auto = !auto">Ускорять сам</button>
          </div>
          <p class="prose">{{ playing ? `Круг ${loops + 1}. ${auto ? 'Каждые 2 круга темп +5%.' : ''}` : 'Нажми «Играть часть»: она пойдёт по кругу с боем и метрономом, аккорд подсвечивается.' }}</p>
          <StrumRow v-if="strum" :pattern="strum.steps" :active="dot" compact />
          <LyricsView :text="cur.text" :map="map" :h="p.settings.h" :active="active" />
        </template>
      </template>
    </div>
    <button v-if="cur" class="cta tap" @click="toggle"><Icon :name="playing ? 'pause' : 'play'" />{{ playing ? 'Стоп' : 'Играть часть' }}</button>
  </section>
</template>

<style scoped>
.lr-hard{background:var(--surface);border-radius:var(--r);padding:12px;display:flex;flex-direction:column;gap:8px}
.lr-move{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lr-move span{flex:1;font:700 15px var(--f-chord);color:var(--chord);min-width:90px}
.lr-move>*:not(span){display:inline-flex;align-items:center}
.lr-tempo{display:flex;gap:10px;align-items:center}.lr-tempo>div{flex:1;text-align:center}
.lr-tempo b{display:block;font:700 28px var(--f-chord)}.lr-tempo small{color:var(--mute);font-size:12px}
</style>
