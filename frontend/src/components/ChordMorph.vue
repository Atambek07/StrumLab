<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { fingerMoves, fingering, shapeOf } from '../lib/chords'

// Схема аккорда с номерами пальцев. С `to` — анимация перехода: пальцы плавно переезжают с первого аккорда на второй.
const props = defineProps({ from: String, to: String, playing: { type: Boolean, default: true } })
const X = (i) => 22 + i * 24, Y = (j) => 34 + j * 28, R = 10
const frets = (sh) => [...(sh || 'xxxxxx')].map((c) => (c === 'x' ? -1 : +c))
const shA = computed(() => shapeOf(props.from)), shB = computed(() => (props.to ? shapeOf(props.to) : null))
// Общий первый лад для обоих аккордов, чтобы пальцы ехали по одной сетке.
const base = computed(() => {
  const all = [...frets(shA.value), ...(shB.value ? frets(shB.value) : [])].filter((v) => v > 0)
  if (!all.length || Math.max(...all) <= 5) return 1
  return Math.max(...all) - Math.min(...all) <= 4 ? Math.min(...all) : Math.min(...frets(shA.value).filter((v) => v > 0))
})
const phase = ref('a')
let timer = 0
function loop() { clearTimeout(timer); if (!props.to || !props.playing) return; timer = setTimeout(() => { phase.value = phase.value === 'a' ? 'b' : 'a'; loop() }, 1500) }
watch(() => [props.from, props.to, props.playing], () => { phase.value = 'a'; loop() }, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
defineExpose({ show: (p) => { clearTimeout(timer); phase.value = p } })

const kinds = computed(() => (shB.value ? Object.fromEntries(fingerMoves(shA.value, shB.value).map((m) => [m.finger, m.kind])) : {}))
function places(sh) {
  const { fingers, barre } = fingering(sh), f = frets(sh), m = {}
  fingers.forEach((n, i) => { if (n && !(barre && n === 1 && i !== barre.from)) m[n] = { i, fret: f[i], barre: n === 1 ? barre : null } })
  return m
}
const dots = computed(() => {
  const A = places(shA.value), B = shB.value ? places(shB.value) : {}, cur = phase.value === 'a' || !shB.value ? A : B
  return [1, 2, 3, 4].map((n) => {
    const p = cur[n] || A[n] || B[n]
    if (!p) return null
    const w = p.barre ? X(5) - X(p.barre.from) + 2 * R : 2 * R
    return { n, on: !!cur[n], x: X(p.i) - R, y: Y(p.fret - base.value) + 14 - R, w, kind: kinds.value[n] }
  }).filter(Boolean)
})
const marks = computed(() => frets(phase.value === 'b' && shB.value ? shB.value : shA.value))
</script>

<template>
  <svg viewBox="0 0 164 186" class="morph" role="img" :aria-label="to ? `Переход ${from} → ${to}` : `Аккорд ${from}: пальцы на схеме`">
    <line v-for="i in 6" :key="'s' + i" :x1="X(i - 1)" :y1="Y(0)" :x2="X(i - 1)" :y2="Y(5)" stroke="currentColor" stroke-opacity=".45" :stroke-width="1 + (6 - i) * 0.25" />
    <line v-for="j in 6" :key="'f' + j" :x1="X(0)" :y1="Y(j - 1)" :x2="X(5)" :y2="Y(j - 1)" stroke="currentColor" :stroke-width="j === 1 && base === 1 ? 4 : 1" :stroke-opacity="j === 1 ? 1 : 0.45" />
    <text v-if="base > 1" :x="X(5) + 12" :y="Y(0) + 18" font-size="11" fill="currentColor">{{ base }} лад</text>
    <text v-for="(v, i) in marks" :key="'m' + i" :x="X(i)" y="22" text-anchor="middle" font-size="12" fill="currentColor" :fill-opacity="v < 0 ? 0.6 : 1">{{ v < 0 ? '×' : v === 0 ? '○' : '' }}</text>
    <text v-for="i in 6" :key="'n' + i" :x="X(i - 1)" y="182" text-anchor="middle" font-size="9" fill="currentColor" fill-opacity=".5">{{ 7 - i }}</text>
    <g v-for="d in dots" :key="d.n" class="fg" :class="[d.kind, { off: !d.on }]" :style="{ transform: `translate(${d.x}px, ${d.y}px)` }">
      <rect :width="d.w" :height="2 * R" :rx="R" :style="{ width: d.w + 'px' }" />
      <text :x="R" :y="R + 4.5" text-anchor="middle" font-size="13" font-weight="700" class="num">{{ d.n }}</text>
    </g>
  </svg>
</template>

<style scoped>
.morph{width:100%;max-width:240px;flex:none;display:block;margin:0 auto;color:var(--ink)} /* flex:none — в прокручиваемой колонке схема иначе сжимается в точку */
.fg{transition:transform .65s var(--ease),opacity .3s}
.fg.off{opacity:0}
.fg rect{fill:var(--chord);transition:width .65s var(--ease)}
.fg .num{fill:var(--accent-ink,#1a1208)}
.fg.stay rect{fill:var(--ok)}
.fg.slide rect{fill:var(--slide)}
@media (prefers-reduced-motion: reduce){.fg,.fg rect{transition:none}}
</style>
