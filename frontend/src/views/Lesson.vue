<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChordDiagram from '../components/ChordDiagram.vue'
import Icon from '../components/Icon.vue'
import { click, ctx, hit, strum } from '../lib/audio'
import { goPath } from '../lib/go'
import { LESSONS } from '../content/learning'
import { toast } from '../lib/toast'
import { useProgress } from '../stores/progress'

const route = useRoute(), router = useRouter(), p = useProgress()
const id = route.params.id
const L = computed(() => LESSONS[id])
const done = computed(() => p.lessons.includes(id))
const playing = ref('')

// Примеры «как надо / как не надо» для уроков.
const SOUNDS = {
  open: () => strum('Am'), mute: () => hit('X', 'Am'),
  ring: () => { strum('Am', { decay: 0.6 }); strum('Am', { at: 0.32, decay: 0.04, vol: 0.05 }) },
  clean: () => strum('F', { gap: 18 }), buzz: () => strum('F', { gap: 18, buzz: true }), dead: () => strum('F', { gap: 18, dead: [3, 4] }),
  bassstrum: () => { const a = ctx(); if (!a) return; for (let i = 0; i < 6; i++) hit(i % 2 ? 'D' : 'B', 'Am', a.currentTime + 0.05 + i * 0.45) },
  strings: () => strum('000000', { gap: 420, decay: 1.2 }),
  click4: () => { for (let i = 0; i < 8; i++) click(i * 0.5, i % 4 === 0) },
  click3: () => { for (let i = 0; i < 6; i++) click(i * 0.5, i % 3 === 0) },
}
// prog:Am,Dm — аккорды по очереди; pattern:шаги:аккорд:темп[:bad] — бой (bad — рука «замирает» на паузах); soft:Am — пальцами.
function special(snd) {
  const [kind, a, b, c, d] = snd.split(':')
  if (kind === 'prog') { a.split(',').forEach((ch, i) => strum(ch, { at: i * 0.9, decay: 1 })); return true }
  if (kind === 'soft') { strum(a, { gap: 35, vol: 0.035 }); return true }
  if (kind === 'pattern') {
    const ac = ctx(); if (!ac) return true
    let t = ac.currentTime + 0.05
    for (let r = 0; r < 2; r++) for (const s of a) { if (s !== '-') hit(s, b, t); t += (30 / +c) * (d === 'bad' && s === '-' ? 1.7 : 1) }
    return true
  }
  return false
}
function listen(snd) { if (!special(snd)) (SOUNDS[snd] || (() => strum(snd)))(); playing.value = snd; setTimeout(() => playing.value === snd && (playing.value = ''), 1400) }
function toggleDone() { p.toggle('lessons', id); if (done.value) toast('Урок пройден') }
</script>
<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>{{ L?.t || 'Урок не найден' }}</h1><div v-if="L">{{ L.kind === 'tech' ? 'Техника' : 'Теория' }} · {{ L.min }} мин · {{ L.lvl }}</div></div></div>
      <div v-if="L" class="lesson">
        <template v-for="([k, v, x], i) in L.b" :key="i">
          <p v-if="k === 'p'">{{ v }}</p>
          <h3 v-else-if="k === 'h'">{{ v }}</h3>
          <div v-else-if="k === 'tip'" class="tipbox">{{ v }}</div>
          <ol v-else-if="k === 'steps'" class="steps"><li v-for="t in v" :key="t">{{ t }}</li></ol>
          <ul v-else-if="k === 'list'" class="bul"><li v-for="t in v" :key="t">{{ t }}</li></ul>
          <div v-else-if="k === 'mist'" class="box"><h5>Частые ошибки</h5><ul class="mist"><li v-for="t in v" :key="t">{{ t }}</li></ul></div>
          <div v-else-if="k === 'listen'" class="listen">
            <button v-for="[lab, snd, tone, sub] in v" :key="snd" class="lbtn tap" :class="[tone, { playing: playing === snd }]" @click="listen(snd)"><i><Icon name="play" /></i><span>{{ lab }}<small v-if="sub">{{ sub }}</small></span></button>
          </div>
          <div v-else-if="k === 'chords'" class="cds"><ChordDiagram v-for="[n, sh, note] in v" :key="n" :name="n" :shape="sh" :note="note" :h="p.settings.h" /></div>
          <router-link v-else-if="k === 'go'" :to="goPath(x)" class="cta tap" style="margin:4px 0 0"><Icon name="play" />{{ v }}</router-link>
        </template>
        <button class="lbtn tap" :class="{ good: done }" @click="toggleDone"><i><Icon name="check" /></i>{{ done ? 'Пройдено' : 'Отметить пройденным' }}</button>
      </div>
    </div>
  </section>
</template>
