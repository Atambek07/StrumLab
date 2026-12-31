<script setup>
import { computed } from 'vue'
import { isBarre, memoMask, parseChordPro, showName } from '../lib/chords'

// map — как показывать аккорд (транспонирование, замены); h — нотация H.
// active — текущий такт при игре по темпу: { line, seg }.
// memo — уровень «Наизусть» 1–5 (сколько аккордов спрятано), peek — номера строк, где аккорды временно показаны.
const props = defineProps({ text: String, map: { type: Function, default: (c) => c }, h: Boolean, huge: Boolean, active: Object, memo: { type: Number, default: 1 }, peek: { type: Object, default: null } })
const lines = computed(() => parseChordPro(props.text))
const mask = computed(() => memoMask(lines.value, props.memo))
const disp = (c) => showName(props.map(c), props.h)
// Строка без слов (только аккорды) — рядом аккордов, а не пустые слоги.
const chordOnly = (l) => l.segs.every((s) => !s.rest.trim() && (!s.chord || s.word === '\u00a0'))
const firstSeg = (l) => l.segs.findIndex((s) => s.chord)
// Что стоит на месте аккорда: имя, точка (здесь смена) или ничего.
function mode(i, j) {
  const m = props.peek?.has(i) ? 'all' : mask.value[i]
  return m === 'all' || (m === 'first' && j === firstSeg(lines.value[i])) ? 'name' : m === 'none' ? 'hide' : 'dot'
}
</script>
<template>
  <div class="lyr" :class="{ huge }">
    <template v-for="(l, i) in lines" :key="i">
      <div v-if="l.type === 'label'" class="lb">{{ l.text }}</div>
      <p v-else-if="l.type === 'line' && chordOnly(l)" class="co" :style="mode(i, firstSeg(l)) === 'hide' ? 'visibility:hidden' : null" :data-i="i" :class="{ cur: active?.line === i, peek: peek?.has(i) }">
        <template v-for="(s, j) in l.segs" :key="j"><b v-if="s.chord" :class="{ barre: mode(i, j) === 'name' && isBarre(map(s.chord)), now: active?.line === i && active?.seg === j, dot: mode(i, j) === 'dot' }">{{ mode(i, j) === 'name' ? disp(s.chord) : '•' }}</b></template>
      </p>
      <p v-else-if="l.type === 'line'" :data-i="i" :class="{ cur: active?.line === i, peek: peek?.has(i) }">
        <template v-for="(s, j) in l.segs" :key="j">
          <span v-if="s.chord && mode(i, j) !== 'hide'" class="w"><b :key="disp(s.chord) + mode(i, j)" :class="{ barre: mode(i, j) === 'name' && isBarre(map(s.chord)), now: active?.line === i && active?.seg === j, dot: mode(i, j) === 'dot' }">{{ mode(i, j) === 'name' ? disp(s.chord) : '•' }}</b>{{ s.word }}</span><template v-else-if="s.chord">{{ s.word }}</template>{{ s.rest }}
        </template>
      </p>
    </template>
  </div>
</template>
