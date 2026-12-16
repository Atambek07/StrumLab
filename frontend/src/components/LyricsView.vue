<script setup>
import { computed } from 'vue'
import { isBarre, parseChordPro, showName } from '../lib/chords'

// map — как показывать аккорд (транспонирование, замены); h — нотация H.
const props = defineProps({ text: String, map: { type: Function, default: (c) => c }, h: Boolean, huge: Boolean })
const lines = computed(() => parseChordPro(props.text))
const disp = (c) => showName(props.map(c), props.h)
</script>
<template>
  <div class="lyr" :class="{ huge }">
    <template v-for="(l, i) in lines" :key="i">
      <div v-if="l.type === 'label'" class="lb">{{ l.text }}</div>
      <p v-else-if="l.type === 'line'">
        <template v-for="(s, j) in l.segs" :key="j">
          <span v-if="s.chord" class="w"><b :key="disp(s.chord)" :class="{ barre: isBarre(map(s.chord)) }">{{ disp(s.chord) }}</b>{{ s.word }}</span>{{ s.rest }}
        </template>
      </p>
    </template>
  </div>
</template>
