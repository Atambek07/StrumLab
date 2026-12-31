<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import SongScheme from '../components/SongScheme.vue'
import { fixChord, substitute, transpose } from '../lib/chords'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

// Шпаргалка для гостей: только схемы песен, крупно. Сначала репертуар (уровень 4–5), ниже — что ещё учишь.
const router = useRouter(), lib = useLibrary(), p = useProgress()
if (!lib.loaded) lib.load()
const lvl = (m) => p.settings.memo?.[m.song.id] || 1
const mine = computed(() => lib.my.filter((m) => lvl(m) >= 4).sort((a, b) => a.song.title.localeCompare(b.song.title, 'ru')))
const learning = computed(() => lib.my.filter((m) => lvl(m) >= 2 && lvl(m) < 4))
const mapFor = (m) => (c) => { const t = transpose(fixChord(p.settings.fixes?.[m.song.id], c), m.transpose || 0); return p.settings.subs ? substitute(t) : t }
</script>
<template>
  <section class="view">
    <div class="body scroll" style="gap:12px">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>Шпаргалка</h1><div>Взгляни — и играй дальше</div></div></div>
      <p v-if="lib.loaded && !mine.length && !learning.length" class="empty"><b>Пока пусто</b>Здесь будут схемы песен, которые ты играешь наизусть. Открой песню, нажми «Играть» и поставь уровень «Наизусть» 2 и выше.</p>
      <template v-for="[title, list] in [['Мой репертуар', mine], ['Почти выучил', learning]]" :key="title">
        <h6 v-if="list.length" class="cheat-h">{{ title }} · {{ list.length }}</h6>
        <router-link v-for="m in list" :key="m.id" :to="`/song/${m.song.id}/play?shift=${m.transpose || 0}&capo=${m.capo ?? ''}`" class="cheat tap">
          <b>{{ m.song.title }}</b><small>{{ m.song.artist }}<template v-if="m.capo"> · капо {{ m.capo }}</template></small>
          <SongScheme :text="m.song.text" :map="mapFor(m)" :h="p.settings.h" big />
        </router-link>
      </template>
    </div>
  </section>
</template>
<style scoped>
.cheat{display:flex;flex-direction:column;gap:4px;color:inherit;text-decoration:none}
.cheat>b{font-size:20px}.cheat>small{color:var(--mute);margin-bottom:4px}
.cheat-h{margin:6px 0 0;font-size:12px;color:var(--mute);text-transform:uppercase;letter-spacing:.06em}
</style>
