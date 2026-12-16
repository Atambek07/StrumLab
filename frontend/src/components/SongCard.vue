<script setup>
import { computed } from 'vue'
import { useProgress } from '../stores/progress'
import { showName, substitute, isBarre } from '../lib/chords'

const props = defineProps({ song: { type: Object, required: true }, highlight: String })
const p = useProgress()
const barre = computed(() => props.song.chords.filter((c) => isBarre(c)))
const subsOk = computed(() => props.song.chords.every((c) => !isBarre(substitute(c))))
const LEVEL = { easy: 'легко', medium: 'средне', hard: 'сложно' }
function hl(t) {
  const q = props.highlight
  if (!q) return null
  const norm = (s) => s.toLowerCase().replace(/ң/g, 'н').replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/ё/g, 'е')
  const i = norm(t).indexOf(norm(q))
  return i < 0 ? null : [t.slice(0, i), t.slice(i, i + q.length), t.slice(i + q.length)]
}
</script>
<template>
  <div class="m">
    <h4><template v-if="hl(song.title)">{{ hl(song.title)[0] }}<mark>{{ hl(song.title)[1] }}</mark>{{ hl(song.title)[2] }}</template><template v-else>{{ song.title }}</template></h4>
    <div class="by">{{ song.artist || 'Исполнитель не указан' }}</div>
    <div class="tags">
      <span v-if="!barre.length" class="tag ok">без баре</span>
      <span v-else-if="p.settings.subs && subsOk" class="tag acc">без баре с заменой</span>
      <span v-else class="tag warn">баре: {{ barre.map((c) => showName(c, p.settings.h)).join(', ') }}</span>
      <span v-if="song.level" class="tag">{{ LEVEL[song.level] }}</span>
      <span v-if="song.capo" class="tag">капо {{ song.capo }}</span>
    </div>
  </div>
</template>
