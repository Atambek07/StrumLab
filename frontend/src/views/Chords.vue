<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ChordDiagram from '../components/ChordDiagram.vue'
import Icon from '../components/Icon.vue'
import { BARRE, OPEN, VOICINGS, isBarre, nextChords } from '../lib/chords'
import { useProgress } from '../stores/progress'

const router = useRouter(), p = useProgress()
const ALL = ['Am', 'C', 'D', 'Dm', 'Em', 'E', 'G', 'A', 'E7', 'A7', 'D7', 'G7', 'B7', 'Am7', 'Em7', 'Dm7', 'Cadd9', 'Fmaj7', 'Bm7', 'Asus2', 'F', 'Bm', 'F#m', 'C#m', 'B', 'Gm']
const f = ref('all')
const list = computed(() => ALL.filter((c) => (OPEN[c] || BARRE[c]) && (f.value === 'all' || (f.value === 'known' ? p.known.includes(c) : f.value === 'new' ? !p.known.includes(c) : isBarre(c)))))
const CH = [['all', 'Все'], ['known', 'Умею'], ['new', 'Не умею'], ['barre', 'Баре']]
const pickVoicing = (c, sh) => p.setSetting('voicings', { ...(p.settings.voicings || {}), [c]: sh })
// Какой аккорд учить дальше: каталог грузится лениво, чтобы не утяжелять экран.
const songs = ref([])
onMounted(async () => { songs.value = (await import('../content/catalog.json')).default.songs })
const next = computed(() => nextChords(songs.value, p.known))
const SUB = [['F', 'Fmaj7', 'Мягче звучит, подходит почти везде'], ['Bm', 'Bm7', 'Или капо на 2 лад и Am'], ['B', 'B7', 'Открытая аппликатура']]
</script>
<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><h1>Аккорды</h1><span style="font-size:13px;color:var(--mute)">умею {{ p.known.length }}</span></div>
      <div class="chips"><button v-for="[k, t] in CH" :key="k" class="chip tap" :class="{ on: f === k }" @click="f = k">{{ t }}</button></div>
      <div v-if="next.length" class="next-chord">
        <div class="sec-h">Что выучить дальше</div>
        <div class="nc-row">
          <div v-for="x in next" :key="x.chord" class="nc">
            <ChordDiagram :name="x.chord" :h="p.settings.h" />
            <small>+{{ x.songs }} {{ x.songs % 10 === 1 && x.songs % 100 !== 11 ? 'песня' : x.songs % 10 >= 2 && x.songs % 10 <= 4 && (x.songs % 100 < 10 || x.songs % 100 >= 20) ? 'песни' : 'песен' }}</small>
            <div class="nc-act">
              <router-link class="ghost-btn tap" :to="`/check/${encodeURIComponent(x.chord)}`">Проверить</router-link>
              <button class="ghost-btn tap" @click="p.toggle('known', x.chord)">Умею</button>
            </div>
          </div>
        </div>
      </div>
      <div style="font-size:12px;color:var(--mute)">Нажми на аккорд, чтобы отметить «умею»</div>
      <div class="cgrid">
        <button v-for="c in list" :key="c" class="tap plain-btn" :aria-pressed="p.known.includes(c)" :aria-label="c + (p.known.includes(c) ? ', умею' : '')" @click="p.toggle('known', c)">
          <ChordDiagram :name="c" :h="p.settings.h" :class="{ known: p.known.includes(c), barre: isBarre(c) }" />
        </button>
      </div>
      <div class="sec-h">Аппликатуры — выбери удобную</div>
      <div v-for="(shapes, c) in VOICINGS" :key="c" class="voic">
        <b>{{ c }}</b>
        <button v-for="(sh, i) in shapes" :key="sh" class="tap" :class="{ on: (p.settings.voicings?.[c] || shapes[0]) === sh }" :aria-pressed="(p.settings.voicings?.[c] || shapes[0]) === sh" :aria-label="`${c}: ${sh}`" @click="pickVoicing(c, sh)">
          <ChordDiagram :name="c" :shape="sh" :note="i ? sh : 'основная'" />
        </button>
      </div>
      <div class="sec-h">Замены для баре</div>
      <div v-for="[a, b, note] in SUB" :key="a" class="sub"><ChordDiagram :name="a" /><span class="arrow">→</span><ChordDiagram :name="b" /><p><b>{{ b }}.</b> {{ note }}</p></div>
    </div>
  </section>
</template>

<style scoped>
.nc-row{display:flex;gap:10px;overflow-x:auto}
.nc{flex:1 0 120px;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;border-radius:14px;background:var(--card,rgba(127,127,127,.08))}
.nc small{font-weight:700;color:var(--ok)}
.nc-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}.nc-act>*{font-size:13px}
</style>
