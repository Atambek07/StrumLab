<script setup>
import { ref, watch } from 'vue'
import { stepsPerBeat } from '../lib/chords'

// Рука над струнами: на каждую ячейку боя идёт вниз (чётная) или вверх (нечётная), даже на паузе — как учат.
const props = defineProps({ pattern: { type: String, required: true }, step: { type: Number, default: -1 }, bpm: { type: Number, default: 70 } })
const Y = [18, 34, 50, 66, 82, 98] // 6-я (толстая) сверху — так струны видит играющий
const pick = ref(null), palm = ref(null), strings = ref([])
const label = ref('')

function shake(i, ms) { strings.value[i]?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(1.6px)' }, { transform: 'translateY(-1.2px)' }, { transform: 'translateY(0)' }], { duration: Math.min(ms, 260), iterations: 2 }) }

watch(() => props.step, (i) => {
  if (i < 0 || !pick.value) { label.value = ''; return }
  const s = props.pattern[i], ms = (60 / props.bpm / stepsPerBeat(props.pattern)) * 1000, down = i % 2 === 0
  if (/[123B]/.test(s)) { // щипок одной струны
    const k = s === 'B' ? 0 : 6 - +s
    pick.value.animate([{ transform: `translateY(${Y[k] - 14}px)`, opacity: 1 }, { transform: `translateY(${Y[k]}px)`, opacity: 1 }], { duration: ms * 0.6, fill: 'forwards', easing: 'ease-out' })
    shake(k, ms); label.value = s === 'B' ? 'бас' : `${s}-я струна`; return
  }
  const from = down ? 0 : 116, to = down ? 116 : 0
  pick.value.animate([{ transform: `translateY(${from}px)`, opacity: s === '-' ? 0.3 : 1 }, { transform: `translateY(${to}px)`, opacity: s === '-' ? 0.3 : 1 }], { duration: ms * 0.85, fill: 'forwards', easing: 'cubic-bezier(.4,0,.6,1)' })
  label.value = s === '-' ? 'пауза — рука идёт мимо' : s === 'X' ? 'глушение ладонью' : down ? 'вниз' : 'вверх'
  if (s === '-') return
  const hit = s === 'U' ? [2, 3, 4, 5] : [0, 1, 2, 3, 4, 5] // вверх задеваем 3–4 тонкие
  hit.forEach((k, j) => setTimeout(() => shake(k, ms), (down ? j : hit.length - j) * 12))
  if (s === 'X') palm.value?.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0 }], { duration: Math.max(ms, 180) })
})
</script>

<template>
  <div class="hand" aria-hidden="true">
    <svg viewBox="0 0 300 116" preserveAspectRatio="none">
      <line v-for="(y, k) in Y" :key="k" :ref="(el) => (strings[k] = el)" x1="0" :y1="y" x2="300" :y2="y" stroke="currentColor" :stroke-width="3 - k * 0.4" stroke-opacity=".55" />
      <rect ref="palm" x="0" y="4" width="300" height="108" rx="10" class="palm" opacity="0" />
      <g ref="pick" style="transform:translateY(0)"><path d="M150 -10 c9 0 13 6 9 13 l-9 13 l-9 -13 c-4 -7 0 -13 9 -13z" class="pk" /></g>
    </svg>
    <span class="hand-l">{{ label || 'Нажми ▶ — рука покажет движение' }}</span>
  </div>
</template>

<style scoped>
.hand{position:relative;background:var(--surface);border-radius:var(--r);padding:12px 12px 8px;color:var(--ink)}
.hand svg{display:block;width:100%;height:116px;overflow:visible}
.pk{fill:var(--accent)}
.palm{fill:var(--warn)}
.hand-l{display:block;text-align:center;font-size:13px;color:var(--mute);margin-top:6px;min-height:18px}
</style>
