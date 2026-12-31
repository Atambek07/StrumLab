<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import StateBox from '../components/StateBox.vue'
import StrumRow from '../components/StrumRow.vue'
import { createBeat } from '../lib/audio'
import { getSong, getStrums } from '../lib/cache'
import { hardMoves, parseChordPro, showName, songParts, fixChord, substitute, timeline, transpose } from '../lib/chords'
import { startListening, whyText } from '../lib/listen'
import { usePractice } from '../lib/practice'
import { useProgress } from '../stores/progress'

// Разучивание по частям: часть играется по кругу, темп начинается с 60% и сам растёт каждые 2 круга.
const route = useRoute(), router = useRouter(), p = useProgress()
usePractice()
const id = route.params.id, shift = +route.query.shift || 0
const song = ref(null), strum = ref(null), error = ref(''), part = ref(0)
const map = (c) => { const t = transpose(fixChord(p.settings.fixes?.[id], c), shift); return p.settings.subs ? substitute(t) : t }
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
// «Слушать меня»: телефон молчит (только метроном), слушает гитару и проверяет каждый удар по текущему аккорду.
const listen = ref(false), micError = ref(''), score = ref(null)
let stopMic = null, now = '', prev = '', starting = false, gone = false
async function startMic() {
  score.value = { ok: 0, all: 0, bad: {} }
  stopMic = await startListening({ chord: () => now, prev: () => prev, candidates: () => cur.value.chords.map(map), onResult: (r, heard) => {
    if (!r) return
    score.value.all++
    if (r.clean) { score.value.ok++; return }
    const key = whyText(r, heard, (c) => showName(c, p.settings.h)) // не просто «грязно», а что именно не так
    score.value.bad[key] = (score.value.bad[key] || 0) + 1
  } })
}
const worst = computed(() => Object.entries(score.value?.bad || {}).sort((a, b) => b[1] - a[1]).slice(0, 3))
let bars = 0
async function toggle() {
  if (beat.state.on) { beat.stop(); stopMic?.(); stopMic = null; playing.value = false; bar.value = -1; dot.value = -1; return }
  if (starting) return // ждём разрешения на микрофон: второе нажатие не открывает второй микрофон
  micError.value = ''
  if (listen.value) {
    starting = true
    try { await startMic() } catch (e) { micError.value = e.message; return } finally { starting = false }
    if (gone) { stopMic?.(); return } // ушли с экрана, пока телефон спрашивал разрешение
  }
  bars = 0; loops.value = 0; bar.value = 0; now = ''; prev = ''
  const pattern = () => { const s = strum.value?.steps || 'D-DU-UDU'; return listen.value ? s.replace(/[^-]/g, '-') : s }
  // Со «Слушать меня» метроном — только тихий щелчок: барабан микрофон принял бы за удар по струнам.
  beat.start(() => ({ pattern: pattern(), bpm: tempo.value, metronome: listen.value ? 'click' : true, chords: cur.value.chords.map(map),
    onStep: (i, ch) => {
      dot.value = i
      if (ch !== now) { prev = now; now = ch }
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
onBeforeUnmount(() => { gone = true; beat.stop(); stopMic?.() })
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
          <div class="lr-listen">
            <button class="chip tap" :class="{ on: listen }" :aria-pressed="listen" :disabled="playing" @click="listen = !listen"><Icon name="sound" />Слушать меня</button>
            <small v-if="listen && !playing">Телефон не играет, только метроном. Играй сам — он скажет, что не так: не тот аккорд, поздняя смена или глухая струна.</small>
          </div>
          <p v-if="micError" class="prose err">{{ micError }}</p>
          <div v-if="score && score.all" class="lr-score" role="status">
            <b>Чисто {{ score.ok }} из {{ score.all }} ударов ({{ Math.round((score.ok / score.all) * 100) }}%)</b>
            <ul v-if="worst.length" class="lr-why"><li v-for="[k, n] in worst" :key="k">{{ k }} <small>×{{ n }}</small></li></ul>
            <span v-else>Без ошибок — можно быстрее.</span>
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
.lr-listen{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lr-listen small{color:var(--mute);font-size:12px;flex:1}
.lr-score{background:var(--surface);border-radius:var(--r);padding:10px 12px;display:flex;flex-direction:column;gap:4px;font-size:14px}.lr-score i{font-style:normal;font-weight:700;color:var(--chord)}
.err{color:var(--warn)}
.lr-tempo b{display:block;font:700 28px var(--f-chord)}.lr-tempo small{color:var(--mute);font-size:12px}
</style>
