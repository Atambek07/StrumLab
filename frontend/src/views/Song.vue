<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChordDiagram from '../components/ChordDiagram.vue'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import SegControl from '../components/SegControl.vue'
import StrumRow from '../components/StrumRow.vue'
import { api } from '../lib/api'
import { createBeat } from '../lib/audio'
import { getSong, getStrums } from '../lib/cache'
import { SUBS, capoFix, isBarre, showName, substitute, transpose } from '../lib/chords'
import { toast } from '../lib/toast'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

const route = useRoute(), router = useRouter(), auth = useAuth(), lib = useLibrary(), p = useProgress()
const song = ref(null), error = ref(''), strum = ref(null)
const shift = ref(0), capoAdd = ref(0)
const entry = computed(() => song.value && lib.entry(song.value.id))
const beat = createBeat(), step = ref(-1)

async function load() {
  try {
    song.value = await getSong(route.params.id)
    shift.value = entry.value?.transpose || 0
    capoAdd.value = entry.value?.capo != null ? entry.value.capo - song.value.capo : 0
    if (song.value.strum) strum.value = (await getStrums()).find((s) => s.slug === song.value.strum) || null
  } catch (e) { error.value = e.status === 404 ? 'Песня не найдена' : e.message }
}
load()

const map = (c) => { const t = transpose(c, shift.value); return p.settings.subs ? substitute(t) : t }
const shown = computed(() => [...new Set((song.value?.chords || []).map(map))])
const barre = computed(() => shown.value.filter(isBarre))
const subbed = computed(() => (p.settings.subs ? (song.value?.chords || []).map((c) => transpose(c, shift.value)).filter((c) => SUBS[c]) : []))
const fix = computed(() => (barre.value.length ? capoFix(song.value.chords, shift.value, p.settings.subs) : 0))
const capo = computed(() => (song.value?.capo || 0) + capoAdd.value)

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
  try { await lib.setStatus(song.value.id, v); toast(`«${song.value.title}»: ${{ want: 'хочу выучить', learn: 'учу', know: 'умею' }[v]}`) } catch (e) { toast(e.message) }
}
function toggleBeat() {
  if (beat.state.on) { beat.stop(); step.value = -1; return }
  beat.start(() => ({ pattern: strum.value.steps, bpm: song.value.bpm || strum.value.default_bpm, chords: song.value.chords.slice(0, 4).map(map), onStep: (i) => (step.value = i) }))
}
onBeforeUnmount(() => { beat.stop(); clearTimeout(saveT) })
const play = () => router.push({ path: `/song/${song.value.id}/play`, query: { shift: shift.value, capo: capo.value } })
</script>

<template>
  <section class="view">
    <div class="body">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button>
        <div class="t"><h1>{{ song?.title || '…' }}</h1><div>{{ song?.artist }}</div></div></div>
      <div v-if="error" class="err-box">{{ error }}</div>
      <template v-if="song">
        <div class="meta">
          <div><small>Тон</small><b class="c">{{ showName(transpose(song.key || '?', shift), p.settings.h) }}</b></div>
          <div><small>Капо</small><b>{{ capo }}</b></div>
          <router-link v-if="strum" :to="`/strum/${strum.slug}`" class="tap" style="background:var(--surface);border-radius:12px;padding:8px 6px;text-align:center"><small style="display:block;font-size:11px;color:var(--mute)">Бой</small><b style="font-size:12px">{{ strum.name.toLowerCase() }}</b></router-link>
          <div v-else><small>Бой</small><b style="font-size:12px;font-family:var(--f-ui)">не выбран</b></div>
          <div><small>Темп</small><b>{{ song.bpm || strum?.default_bpm || '—' }}</b></div>
        </div>
        <SegControl :options="statusOpts" :model-value="entry?.status" label="Статус песни" @update:model-value="setStatus" />
        <div class="tools">
          <div class="step"><button class="tap" aria-label="На полтона ниже" @click="shift = Math.max(shift - 1, -6)"><span>−</span></button><b>{{ shift > 0 ? '+' : '' }}{{ shift }}</b><button class="tap" aria-label="На полтона выше" @click="shift = Math.min(shift + 1, 6)"><span>+</span></button></div>
          <button class="hint tap" @click="hint">
            <template v-if="barre.length"><b class="w" style="color:var(--warn)">Баре: {{ barre.map((c) => showName(c, p.settings.h)).join(', ') }}.</b> <u v-if="fix > 0">Капо на {{ fix }}</u><span v-if="fix > 0"> уберёт баре</span><span v-else> Попробуй другой тон</span></template>
            <template v-else-if="subbed.length"><b>Без баре.</b> {{ subbed.map((c) => c + ' → ' + SUBS[c]).join(', ') }}. <u>Вернуть</u></template>
            <template v-else><b>Без баре.</b> Все аккорды открытые</template>
          </button>
        </div>
        <div class="cds"><ChordDiagram v-for="c in shown" :key="c" :name="c" :h="p.settings.h" /></div>
        <div v-if="strum" class="song-strum"><StrumRow :pattern="strum.steps" :active="step" /><button class="mini tap" :aria-label="beat.state.on ? 'Остановить бой' : 'Послушать бой'" @click="toggleBeat"><Icon :name="beat.state.on ? 'pause' : 'play'" /></button></div>
        <LyricsView class="scroll" :text="song.text" :map="map" :h="p.settings.h" />
        <p v-if="song.is_popular" class="prose">Текст песни не храним: открой источник и сыграй по аккордам выше. Свой текст можно добавить как свою песню.</p>
      </template>
    </div>
    <button v-if="song" class="cta tap" @click="play"><Icon name="play" />Играть</button>
  </section>
</template>
