<script setup>
import { computed } from 'vue'
import { isBarre, parseChordPro, showName } from '../lib/chords'

// map — как показывать аккорд (транспонирование, замены); h — нотация H.
// active — текущий такт при игре по темпу: { line, seg }.
const props = defineProps({ text: String, map: { type: Function, default: (c) => c }, h: Boolean, huge: Boolean, active: Object })
const lines = computed(() => parseChordPro(props.text))
const disp = (c) => showName(props.map(c), props.h)
// Строка без слов (только аккорды) — рядом аккордов, а не пустые слоги.
const chordOnly = (l) => l.segs.every((s) => !s.rest.trim() && (!s.chord || s.word === '\u00a0'))
</script>
<template>
  <div class="lyr" :class="{ huge }">
    <template v-for="(l, i) in lines" :key="i">
      <div v-if="l.type === 'label'" class="lb">{{ l.text }}</div>
      <p v-else-if="l.type === 'line' && chordOnly(l)" class="co" :data-i="i" :class="{ cur: active?.line === i }">
        <template v-for="(s, j) in l.segs" :key="j"><b v-if="s.chord" :class="{ barre: isBarre(map(s.chord)), now: active?.line === i && active?.seg === j }">{{ disp(s.chord) }}</b></template>
      </p>
      <p v-else-if="l.type === 'line'" :data-i="i" :class="{ cur: active?.line === i }">
        <template v-for="(s, j) in l.segs" :key="j">
          <span v-if="s.chord" class="w"><b :key="disp(s.chord)" :class="{ barre: isBarre(map(s.chord)), now: active?.line === i && active?.seg === j }">{{ disp(s.chord) }}</b>{{ s.word }}</span>{{ s.rest }}
        </template>
      </p>
    </template>
  </div>
</template>
