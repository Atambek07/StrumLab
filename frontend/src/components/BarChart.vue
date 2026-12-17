<script setup>
import { computed, ref } from 'vue'

// Один ряд: столбики от нуля, скруглённый верх 4px, зазор 2px; подпись только у последнего значения; нажатие показывает точное.
const props = defineProps({ items: { type: Array, required: true }, unit: { type: String, default: '' }, label: { type: String, required: true }, height: { type: Number, default: 96 } })
const W = 24, GAP = 2, TOP = 16
const max = computed(() => Math.max(1, ...props.items.map((x) => x.value)))
const lastIdx = computed(() => props.items.findLastIndex((x) => x.value > 0))
const active = ref(-1)
const bars = computed(() => props.items.map((x, i) => {
  const h = x.value > 0 ? Math.max(3, ((props.height - TOP) * x.value) / max.value) : 0
  const x0 = i * W + GAP / 2, w = W - GAP, y = props.height - h, r = Math.min(4, h, w / 2)
  return { ...x, i, x0, w, y, h, d: h ? `M${x0},${props.height}V${y + r}Q${x0},${y} ${x0 + r},${y}H${x0 + w - r}Q${x0 + w},${y} ${x0 + w},${y + r}V${props.height}Z` : '' }
}))
const shown = computed(() => props.items[active.value >= 0 ? active.value : lastIdx.value])
const summary = computed(() => `${props.label}: ${props.items.map((x) => `${x.short} ${x.value}${props.unit}`).join(', ')}`)
</script>

<template>
  <div class="bars">
    <svg :viewBox="`0 0 ${items.length * W} ${height + 18}`" :style="{ maxWidth: items.length * 40 + 'px' }" role="img" :aria-label="summary" @mouseleave="active = -1">
      <line x1="0" :x2="items.length * W" :y1="height + 0.5" :y2="height + 0.5" class="base" />
      <g v-for="b in bars" :key="b.i" @mouseenter="active = b.i" @click="active = active === b.i ? -1 : b.i">
        <rect :x="b.i * W" y="0" :width="W" :height="height + 18" fill="transparent" />
        <path v-if="b.d" :d="b.d" class="bar" :class="{ dim: active >= 0 && active !== b.i }" />
        <text v-if="b.i === (active >= 0 ? active : lastIdx) && b.value" :x="b.x0 + b.w / 2" :y="b.y - 4" text-anchor="middle" class="val">{{ b.value }}</text>
        <text :x="b.x0 + b.w / 2" :y="height + 14" text-anchor="middle" class="tick" :class="{ now: b.now }">{{ b.short }}</text>
      </g>
    </svg>
    <div class="cap" aria-live="polite">{{ shown ? `${shown.title}: ${shown.value} ${unit}` : 'Пока нет данных' }}</div>
    <table class="sr-only"><caption>{{ label }}</caption><tr v-for="x in items" :key="x.title"><th>{{ x.title }}</th><td>{{ x.value }} {{ unit }}</td></tr></table>
  </div>
</template>

<style scoped>
.bars svg{display:block;width:100%;height:auto;overflow:visible}
.base{stroke:var(--line);stroke-width:1}
.bar{fill:var(--accent);transition:opacity .2s}
.bar.dim{opacity:.4}
.val{font:700 10px var(--f-chord);fill:var(--ink)}
.tick{font:500 9px var(--f-ui);fill:var(--mute)}
.tick.now{fill:var(--ink);font-weight:700}
.cap{font-size:12px;color:var(--mute);margin-top:4px;min-height:16px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
</style>
