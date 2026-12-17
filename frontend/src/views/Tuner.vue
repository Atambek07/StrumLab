<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { ctx, strum } from '../lib/audio'
import { STRINGS, detectPitch, nearestString } from '../lib/pitch'

const router = useRouter()
const on = ref(false), error = ref(''), freq = ref(-1)
let stream = null, raf = 0, analyser = null, buf = null
const recent = []

async function start() {
  error.value = ''
  if (!navigator.mediaDevices?.getUserMedia) { error.value = 'Тюнеру нужен микрофон, а браузер его не даёт. Открой сайт по HTTPS в Chrome или Safari.'; return }
  try {
    // Без шумодава и автогромкости: они искажают ноту.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
  } catch (e) {
    error.value = e.name === 'NotAllowedError' ? 'Нет доступа к микрофону. Разреши его в настройках браузера для этого сайта.' : 'Микрофон не найден или занят другим приложением.'
    return
  }
  const ac = ctx()
  analyser = ac.createAnalyser(); analyser.fftSize = 4096
  ac.createMediaStreamSource(stream).connect(analyser)
  buf = new Float32Array(analyser.fftSize)
  on.value = true
  loop()
}
function loop() {
  analyser.getFloatTimeDomainData(buf)
  const f = detectPitch(buf, analyser.context.sampleRate)
  if (f > 0) { recent.push(f); if (recent.length > 5) recent.shift() } else recent.length = 0
  freq.value = recent.length >= 3 ? [...recent].sort((a, b) => a - b)[recent.length >> 1] : -1 // медиана гасит скачки
  raf = requestAnimationFrame(loop)
}
function stop() {
  cancelAnimationFrame(raf)
  stream?.getTracks().forEach((t) => t.stop())
  stream = null; on.value = false; freq.value = -1
}
onBeforeUnmount(stop)

const r = computed(() => (freq.value > 0 ? nearestString(freq.value) : null))
const c = computed(() => (r.value ? Math.max(-50, Math.min(50, r.value.cents)) : 0))
const verdict = computed(() => !r.value ? 'Дёрни одну открытую струну' : Math.abs(r.value.cents) < 5 ? 'Точно!' : r.value.cents < 0 ? 'Ниже — подтяни колок' : 'Выше — ослабь колок')
const REF = ['0xxxxx', 'x0xxxx', 'xx0xxx', 'xxx0xx', 'xxxx0x', 'xxxxx0']
</script>

<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>Тюнер</h1><div>Стандартный строй E A D G B E</div></div></div>
      <div v-if="error" class="err-box">{{ error }}</div>
      <div class="tuner" :class="{ ok: r && Math.abs(r.cents) < 5 }">
        <div class="t-note">{{ r ? r.note : '—' }}<small>{{ r ? `${r.string}-я струна · ${freq.toFixed(1)} Гц` : on ? 'слушаю…' : 'микрофон выключен' }}</small></div>
        <div class="t-scale" role="meter" aria-label="Отклонение в центах" :aria-valuenow="Math.round(c)" aria-valuemin="-50" aria-valuemax="50">
          <span v-for="n in 11" :key="n" :class="{ mid: n === 6 }" />
          <i class="needle" :style="{ transform: `translateX(-50%) rotate(${c * 0.9}deg)` }" />
        </div>
        <div class="t-verdict" aria-live="polite">{{ verdict }}<small v-if="r">{{ r.cents > 0 ? '+' : '' }}{{ Math.round(r.cents) }} центов</small></div>
      </div>
      <button v-if="!on" class="cta tap" style="margin:0" @click="start"><Icon name="sound" />Включить микрофон</button>
      <button v-else class="ghost-btn tap" style="align-self:center" @click="stop">Выключить микрофон</button>
      <div class="sec-h">Эталон: послушай струну</div>
      <div class="chips" style="flex-wrap:wrap">
        <button v-for="([n, s], i) in STRINGS" :key="s" class="chip tap" :class="{ on: r?.string === s }" @click="strum(REF[i], { decay: 2 })">{{ s }} · {{ n }}</button>
      </div>
      <p class="prose">Держи телефон у грифа, играй по одной открытой струне и дай ей прозвучать. В шумной комнате тюнер может путаться.</p>
    </div>
  </section>
</template>

<style scoped>
.tuner{background:var(--surface);border-radius:20px;padding:20px 16px;display:flex;flex-direction:column;align-items:center;gap:14px;transition:box-shadow .3s}
.tuner.ok{box-shadow:inset 0 0 0 2px var(--ok)}
.t-note{font:700 72px/1 var(--f-display);text-align:center}
.t-note small,.t-verdict small{display:block;font:500 13px var(--f-ui);color:var(--mute);margin-top:6px}
.t-scale{position:relative;width:100%;height:90px;display:flex;justify-content:space-between;align-items:flex-end;padding:0 6px}
.t-scale span{width:2px;height:14px;background:var(--line);border-radius:1px}
.t-scale span.mid{height:26px;background:var(--ok)}
.needle{position:absolute;left:50%;bottom:0;width:3px;height:84px;background:var(--accent);border-radius:2px;transform-origin:50% 100%;transition:transform .12s linear}
.tuner.ok .needle{background:var(--ok)}
.t-verdict{font-size:18px;font-weight:600;text-align:center}
.tuner.ok .t-verdict{color:var(--ok)}
</style>
