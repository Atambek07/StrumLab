<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { openMic } from '../lib/listen'
import { STRINGS, detectPitch, nearestString } from '../lib/tuner'

// Тюнер: дёрни открытую струну — стрелка показывает, подтянуть или ослабить. Ровно — зелёным.
const router = useRouter()
const on = ref(false), starting = ref(false), error = ref(''), hit = ref(null)
let mic = null, timer = 0, alive = true
const last = []
async function toggle() {
  if (mic) { stop(); return }
  error.value = ''; starting.value = true
  try {
    const m = await openMic(4096)
    if (!alive) return m.stop() // ушли с экрана, пока спрашивалось разрешение
    mic = m; on.value = true
    const buf = new Float32Array(4096)
    timer = setInterval(() => {
      mic.an.getFloatTimeDomainData(buf)
      const hz = detectPitch(buf, mic.ac.sampleRate)
      if (!hz) return
      last.push(hz); if (last.length > 5) last.shift()
      hit.value = nearestString([...last].sort((a, b) => a - b)[last.length >> 1]) // медиана: стрелка не дёргается
    }, 90)
  } catch (e) { error.value = e.message } finally { starting.value = false }
}
function stop() { clearInterval(timer); mic?.stop(); mic = null; on.value = false; hit.value = null; last.length = 0 }
onBeforeUnmount(() => { alive = false; stop() })
const inTune = computed(() => hit.value && Math.abs(hit.value.cents) <= 5)
const hint = computed(() => !hit.value ? '' : inTune.value ? 'Ровно!' : hit.value.cents > 0 ? 'Выше нужного — ослабь колок' : 'Ниже нужного — подтяни колок')
</script>

<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>Тюнер</h1><div>Дёрни одну открытую струну</div></div></div>
      <div class="tuner" :class="{ ok: inTune }" role="status" aria-live="polite">
        <b class="tn-note">{{ hit ? hit.note : '—' }}</b>
        <small>{{ hit ? `${hit.n}-я струна · ${hit.ru}` : on ? 'Слушаю…' : 'Нажми «Включить»' }}</small>
        <div class="tn-scale" aria-hidden="true"><i v-for="k in 11" :key="k" :class="{ mid: k === 6 }" /><span class="tn-needle" :style="{ left: 50 + Math.max(-50, Math.min(50, hit?.cents || 0)) + '%' }" /></div>
        <p>{{ hint }}<template v-if="hit && !inTune"> ({{ hit.cents > 0 ? '+' : '' }}{{ hit.cents }} центов)</template></p>
      </div>
      <div v-if="error" class="err-box" role="alert">{{ error }}</div>
      <div class="tn-strings"><span v-for="s in STRINGS" :key="s.n" :class="{ on: hit?.n === s.n }"><b>{{ s.n }}</b>{{ s.note }}</span></div>
      <p class="prose">Обычный строй: 6-я струна (самая толстая) — E (ми), 5-я — A, 4-я — D, 3-я — G, 2-я — B, 1-я — E. Дёргай по одной и держи телефон рядом с гитарой.</p>
    </div>
    <button class="cta tap" :disabled="starting" @click="toggle"><Icon :name="on ? 'pause' : 'sound'" />{{ starting ? 'Включаю микрофон…' : on ? 'Выключить' : 'Включить' }}</button>
  </section>
</template>

<style scoped>
.tuner{background:var(--surface);border-radius:var(--r);padding:20px 16px;text-align:center;display:flex;flex-direction:column;gap:8px;box-shadow:inset 0 0 0 2px transparent;transition:box-shadow .2s}
.tuner.ok{box-shadow:inset 0 0 0 2px var(--ok)}
.tn-note{font:700 64px/1 var(--f-chord);color:var(--chord)}.tuner.ok .tn-note{color:var(--ok)}
.tuner small{color:var(--mute)}.tuner p{margin:0;font-weight:600;min-height:1.4em}
.tn-scale{position:relative;height:36px;display:flex;justify-content:space-between;align-items:flex-end;margin:8px 6px 0}
.tn-scale i{width:2px;height:10px;background:var(--line)}.tn-scale i.mid{height:22px;background:var(--ok)}
.tn-needle{position:absolute;bottom:0;width:4px;height:34px;margin-left:-2px;border-radius:2px;background:var(--accent);transition:left .12s}
.tn-strings{display:flex;gap:6px}.tn-strings span{flex:1;text-align:center;padding:8px 0;border-radius:10px;background:var(--surface);font:700 16px var(--f-chord)}
.tn-strings span b{display:block;font-size:11px;color:var(--mute)}.tn-strings span.on{background:var(--accent);color:var(--accent-ink)}.tn-strings span.on b{color:var(--accent-ink)}
@media (prefers-reduced-motion: reduce){.tn-needle,.tuner{transition:none}}
</style>
