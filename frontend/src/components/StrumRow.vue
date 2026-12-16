<script setup>
import { computed } from 'vue'
import { STRUM_SYM, strumCounts } from '../lib/chords'

const props = defineProps({ pattern: { type: String, required: true }, active: { type: Number, default: -1 }, compact: Boolean, big: Boolean })
const cells = computed(() => [...props.pattern].map((s, i) => ({ s, sym: STRUM_SYM[s], count: strumCounts(props.pattern)[i % 8] })))
</script>
<template>
  <div class="strum" :class="{ big }" :aria-label="'Бой ' + pattern">
    <div v-for="(c, i) in cells" :key="i" :class="{ x: c.s === 'X', p: c.s === '-', on: i === active }">
      <span>{{ c.sym }}</span><small v-if="!compact">{{ c.count }}</small>
    </div>
  </div>
</template>
