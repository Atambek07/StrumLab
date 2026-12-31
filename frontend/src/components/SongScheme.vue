<script setup>
import { computed } from 'vue'
import { showName, songScheme } from '../lib/chords'

// Схема песни: каждая часть — один круг аккордов и сколько раз он повторяется. Её проще запомнить, чем аккорды над строками.
const props = defineProps({ text: String, map: { type: Function, default: (c) => c }, h: Boolean, big: Boolean })
const rows = computed(() => songScheme(props.text))
const d = (c) => showName(props.map(c), props.h)
const times = (n) => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'раза' : 'раз'}`
</script>
<template>
  <div v-if="rows.length" class="scheme" :class="{ big }">
    <div v-for="(r, i) in rows" :key="i" class="sc-row">
      <small>{{ r.name }}<template v-if="r.count > 1"> · в песне {{ times(r.count) }}</template></small>
      <span class="sc-ch"><b v-for="(c, j) in r.loop" :key="j">{{ d(c) }}</b><em v-if="r.times > 1">×{{ r.times }}</em><template v-if="r.tail.length"><i>и</i><b v-for="(c, j) in r.tail" :key="'t' + j">{{ d(c) }}</b></template></span>
    </div>
  </div>
</template>
<style scoped>
.scheme{display:flex;flex-direction:column;gap:8px;background:var(--surface);border-radius:var(--r);padding:12px 14px}
.sc-row{display:flex;flex-direction:column;gap:2px}.sc-row small{color:var(--mute);font-size:12px}
.sc-ch{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.sc-ch b{font:700 17px var(--f-chord);color:var(--chord)}.sc-ch em{font-style:normal;font-weight:700;color:var(--accent)}.sc-ch i{font-style:normal;color:var(--mute);font-size:13px}
.big .sc-ch b{font-size:30px}.big .sc-ch em{font-size:22px}.big .sc-row small{font-size:14px}.big{gap:14px;padding:16px}
</style>
