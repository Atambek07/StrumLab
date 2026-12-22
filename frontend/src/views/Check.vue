<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChordDiagram from '../components/ChordDiagram.vue'
import Icon from '../components/Icon.vue'
import { shapeOf, showName } from '../lib/chords'
import { NOTE_RU, chordStrings, startListening } from '../lib/listen'
import { useProgress } from '../stores/progress'

// Проверка на слух: ставишь аккорд, бьёшь по струнам — микрофон говорит, какие струны не звучат и нет ли лишней ноты.
const route = useRoute(), router = useRouter(), p = useProgress()
const BASIC = ['Am', 'C', 'D', 'Dm', 'Em', 'E', 'G', 'A']
const list = computed(() => { const l = String(route.query.list || '').split(',').filter((c) => c && shapeOf(c)); return l.length ? l : BASIC })
const chord = ref(shapeOf(route.params.chord || '') ? route.params.chord : list.value[0])
const on = ref(false), starting = ref(false), level = ref(0), result = ref(null), error = ref(''), streak = ref(0)
let stop = null, alive = true
async function toggle() {
  if (stop) { stop(); stop = null; on.value = false; level.value = 0; return }
  error.value = ''; starting.value = true
  try {
    const s = await startListening({ chord: () => chord.value, onLevel: (v) => (level.value = v), onResult: (r) => { result.value = r; streak.value = r?.clean ? streak.value + 1 : 0 } })
    if (!alive) return s() // ушли с экрана, пока спрашивалось разрешение
    stop = s; on.value = true
  } catch (e) { error.value = e.message } finally { starting.value = false }
}
watch(chord, () => { result.value = null; streak.value = 0 })
onBeforeUnmount(() => { alive = false; stop?.() })
const strings = computed(() => chordStrings(chord.value) || [])
const NUM = [6, 5, 4, 3, 2, 1]
const tips = computed(() => {
  const r = result.value, t = []
  if (!r) return t
  r.strings.forEach((s, i) => { if (s === 'quiet') t.push(`${NUM[i]}-я струна (${NOTE_RU[strings.value[i] % 12]}) не звучит: прижми её кончиком пальца ближе к ладу и не касайся подушечкой соседних.`) })
  if (r.extra >= 0) t.push(`Слышна нота «${NOTE_RU[r.extra]}», а её нет в ${chord.value}. Сверь лады со схемой и не задевай струны с крестиком.`)
  if (!t.length && !r.clean) t.push(`Звучит не совсем как ${chord.value}. Сверь пальцы со схемой и ударь ещё раз.`)
  return t
})
const next = computed(() => list.value[(list.value.indexOf(chord.value) + 1) % list.value.length])
const known = computed(() => p.known.includes(chord.value))
</script>

<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>Проверка на слух</h1><div>Микрофон слышит, чисто ли звучит аккорд</div></div></div>
      <div class="chips"><button v-for="c in list" :key="c" class="chip tap" :class="{ on: c === chord }" :aria-pressed="c === chord" @click="chord = c">{{ showName(c, p.settings.h) }}</button></div>
      <div class="chk-card">
        <ChordDiagram :name="chord" :h="p.settings.h" class="big" />
        <div class="chk-strings" role="list" aria-label="Струны">
          <div v-for="(m, i) in strings" :key="i" role="listitem" class="chk-s" :class="result?.strings[i] || (m == null ? 'mute' : '')">
            <b>{{ NUM[i] }}</b><small>{{ m == null ? '×' : NOTE_RU[m % 12] }}</small>
            <i>{{ m == null ? '—' : !result ? '·' : result.strings[i] === 'ok' ? '✓' : '!' }}</i>
          </div>
        </div>
      </div>
      <div v-if="error" class="err-box" role="alert">{{ error }}</div>
      <div v-if="result" class="chk-verdict" :class="{ good: result.clean }" role="status">
        <b>{{ result.clean ? (streak > 1 ? `Чисто! ${streak} раза подряд` : 'Чисто! Все струны звучат') : 'Почти. Вот что поправить:' }}</b>
        <p v-for="t in tips" :key="t">{{ t }}</p>
        <div v-if="result.clean" class="chk-actions">
          <button v-if="streak >= 3 && !known" class="ghost-btn tap" @click="p.toggle('known', chord)">Отметить «умею»</button>
          <button v-if="list.length > 1" class="ghost-btn tap" @click="chord = next">Дальше: {{ showName(next, p.settings.h) }}</button>
        </div>
      </div>
      <p v-else-if="on" class="prose" role="status">Поставь {{ showName(chord, p.settings.h) }}, ударь по всем струнам вниз и дай прозвучать.</p>
      <p v-else class="prose">Сначала <router-link to="/tuner" style="color:var(--accent);font-weight:600">настрой гитару тюнером</router-link>: расстроенная струна звучит «не той нотой». Положи телефон в полуметре от гитары, где тихо. Нажми «Слушать», поставь аккорд и ударь по струнам.</p>
      <div v-if="on" class="chk-level" aria-hidden="true"><i :style="{ width: level * 100 + '%' }" /></div>
    </div>
    <button class="cta tap" :disabled="starting" @click="toggle"><Icon :name="on ? 'pause' : 'sound'" />{{ starting ? 'Включаю микрофон…' : on ? 'Стоп' : 'Слушать' }}</button>
  </section>
</template>
