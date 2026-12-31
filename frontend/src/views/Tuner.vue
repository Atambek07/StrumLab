<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { openMic } from '../lib/listen'
import { STRINGS, detectPitch, nearestNote, nearestString } from '../lib/tuner'

// Тюнер: дёрни открытую струну — стрелка показывает, подтянуть или ослабить. Ровно — зелёным.
const router = useRouter()
const on = ref(false), starting = ref(false), error = ref(''), hit = ref(null), heard = ref(null)
const lock = ref(0) // 0 — струна угадывается сама; номер — настраиваем именно её
let mic = null, timer = 0, alive = true, quietAt = 0
const last = []
const show = () => { const hz = [...last].sort((a, b) => a - b)[last.length >> 1]; hit.value = nearestString(hz, lock.value); heard.value = nearestNote(hz) } // медиана: стрелка не дёргается
function pick(n) { lock.value = lock.value === n ? 0 : n; if (last.length) show() }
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
      const hz = detectPitch(buf, mic.ac.sampleRate), now = performance.now()
      if (!hz) { if (hit.value && now - quietAt > 2500) { hit.value = null; heard.value = null; last.length = 0 } return } // струна затихла — не держим старое показание
      quietAt = now
      if (last.length && Math.abs(Math.log2(hz / last[last.length - 1])) > 1 / 12) last.length = 0 // дёрнул другую струну — не смешиваем с прошлой
      last.push(hz); if (last.length > 5) last.shift()
      show()
    }, 90)
  } catch (e) { error.value = e.message } finally { starting.value = false }
}
function stop() { clearInterval(timer); mic?.stop(); mic = null; on.value = false; hit.value = null; heard.value = null; last.length = 0 }
onBeforeUnmount(() => { alive = false; stop() })
const inTune = computed(() => hit.value && !hit.value.octave && Math.abs(hit.value.cents) <= 5)
const hint = computed(() => !hit.value ? '' : hit.value.octave && Math.abs(hit.value.cents) <= 5 ? `Ровно, если это ${hit.value.n}-я струна. Дёргаешь другую — нажми на неё ниже` : inTune.value ? 'Ровно!' : Math.abs(hit.value.cents) > 300 ? (hit.value.cents > 0 ? 'Сильно выше — ослабляй понемногу' : 'Сильно ниже — подтягивай понемногу') : hit.value.cents > 0 ? 'Выше нужного — ослабь колок' : 'Ниже нужного — подтяни колок')
</script>

<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>Тюнер</h1><div>Дёрни одну открытую струну</div></div></div>
      <div class="tuner" :class="{ ok: inTune }" role="status" aria-live="polite">
        <b class="tn-note">{{ hit ? hit.note : '—' }}</b>
        <small>{{ hit ? `${hit.n}-я струна · ${hit.ru}${lock ? ' (выбрана)' : ''}` : on ? 'Слушаю… дёрни струну' : 'Нажми «Включить»' }}</small>
        <small v-if="heard && !inTune" class="tn-heard">Звучит {{ heard.name }}{{ heard.octave }}</small>
        <div class="tn-scale" aria-hidden="true"><i v-for="k in 11" :key="k" :class="{ mid: k === 6 }" /><span class="tn-needle" :style="{ left: 50 + Math.max(-50, Math.min(50, hit?.cents || 0)) + '%' }" /></div>
        <p>{{ hint }}<template v-if="hit && !inTune"> ({{ hit.cents > 0 ? '+' : '' }}{{ hit.cents }} центов)</template></p>
      </div>
      <div v-if="error" class="err-box" role="alert">{{ error }}</div>
      <div class="tn-strings" role="group" aria-label="Какую струну настраиваешь"><button v-for="s in STRINGS" :key="s.n" class="tap" :class="{ on: hit?.n === s.n, lock: lock === s.n }" :aria-pressed="lock === s.n" :aria-label="`${s.n}-я струна ${s.note}`" @click="pick(s.n)"><b>{{ s.n }}</b>{{ s.note }}</button></div>
      <p class="prose" style="margin:0;font-size:13px">{{ lock ? 'Настраиваешь выбранную струну. Нажми на неё ещё раз — тюнер снова будет угадывать сам.' : 'Тюнер показал не ту струну? Нажми на нужную — он будет сверять с ней, даже если она сильно расстроена.' }}</p>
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
.tn-strings{display:flex;gap:6px}.tn-strings button{flex:1;text-align:center;padding:8px 0;border:0;border-radius:10px;background:var(--surface);color:inherit;font:700 16px var(--f-chord)}
.tn-strings button b{display:block;font-size:11px;color:var(--mute)}.tn-strings button.on{background:var(--accent);color:var(--accent-ink)}.tn-strings button.on b{color:var(--accent-ink)}
.tn-strings button.lock{box-shadow:inset 0 0 0 2px var(--accent)}.tn-heard{font-size:12px}
@media (prefers-reduced-motion: reduce){.tn-needle,.tuner{transition:none}}
</style>
