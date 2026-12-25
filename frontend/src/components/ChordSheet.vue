<script setup>
import { computed, ref, watch } from 'vue'
import ChordMorph from './ChordMorph.vue'
import { strum } from '../lib/audio'
import { CHORD_RE, SUBS, chordKind, fixOptions, fingerMoves, fingering, isBarre, normalize, shapeOf, showName } from '../lib/chords'
import { NOTE_RU, chordStrings } from '../lib/listen'

// Карточка аккорда: как держать (пальцы), что это за аккорд, и как перейти на следующий аккорд песни — с анимацией.
const props = defineProps({ chord: String, chords: { type: Array, default: () => [] }, next: String, h: Boolean, fixable: Boolean })
const emit = defineEmits(['close', 'fix'])
const FINGER = ['', 'указательный', 'средний', 'безымянный', 'мизинец']
const str = (i) => `${6 - i}-й струне`, strFrom = (i) => `${6 - i}-й струны`, strTo = (i) => `${6 - i}-ю струну`
const to = ref(props.next)
watch(() => [props.chord, props.next], () => (to.value = props.next))
const playing = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches)

const shape = computed(() => shapeOf(props.chord))
const kind = computed(() => chordKind(props.chord))
const notes = computed(() => [...new Set((chordStrings(props.chord) || []).filter((m) => m != null).map((m) => NOTE_RU[m % 12]))])
const tips = computed(() => {
  const sh = shape.value
  if (!sh) return []
  const f = [...sh], { fingers, barre } = fingering(sh), t = []
  const muted = f.map((c, i) => (c === 'x' ? 6 - i : 0)).filter(Boolean), open = f.map((c, i) => (c === '0' ? 6 - i : 0)).filter(Boolean)
  if (barre) t.push(`Баре: указательный палец ложится на ${barre.fret} лад от ${6 - barre.from}-й до 1-й струны. Прижимай ребром пальца, ближе к ладовой пластине.`)
  fingers.map((n, i) => [n, i]).filter(([n]) => n && !(barre && n === 1)).sort((a, b) => a[0] - b[0]).forEach(([n, i]) => t.push(`${n} — ${FINGER[n]} палец: ${f[i]} лад на ${str(i)}.`))
  if (muted.length) t.push(`${muted.join(' и ')}-ю струну не играй: бей начиная с ${Math.max(...[1, 2, 3, 4, 5, 6].filter((s) => !muted.includes(s)))}-й.`)
  if (open.length) t.push(`Открытые струны (${open.join(', ')}) должны звенеть: держи пальцы «домиком», подушечками не касайся соседних струн.`)
  if (SUBS[props.chord]) t.push(`Трудно с баре? Замени на ${SUBS[props.chord]}: звучит похоже, играется без баре.`)
  return t
})

// Переход: что делает каждый палец.
const moves = computed(() => (to.value && shape.value && shapeOf(to.value) ? fingerMoves(shape.value, shapeOf(to.value)) : []))
const steps = computed(() => {
  const m = moves.value, out = []
  const shifted = m.filter((x) => x.kind === 'move')
  // Все переставляемые пальцы сдвигаются на одно и то же число струн — это одно движение рукой (Am → E, Am → Dm).
  const d = shifted.length >= 2 && shifted.every((x) => x.to.string - x.from.string === shifted[0].to.string - shifted[0].from.string) ? shifted[0].to.string - shifted[0].from.string : 0
  if (d) {
    const fretMoved = shifted.filter((x) => x.to.fret !== x.from.fret)
    out.push(`${fretMoved.length ? 'Почти та же форма' : 'Та же форма'}: сдвинь пальцы ${shifted.map((x) => x.finger).join(', ')} разом на ${Math.abs(d)} ${Math.abs(d) === 1 ? 'струну' : 'струны'} к ${d > 0 ? 'тонким' : 'толстым'}${fretMoved.length ? '' : ', лады те же'}.`)
    fretMoved.forEach((x) => out.push(`${x.finger}-й палец при этом уходит ${x.to.fret > x.from.fret ? 'дальше' : 'ближе'}: на ${x.to.fret} лад.`))
  }
  for (const x of m) {
    if (x.kind === 'stay') out.push(`${x.finger}-й палец не отрывай: он остаётся на ${str(x.from.string)}, ${x.from.fret} лад. Это опора, от него ставь остальные.`)
    else if (x.kind === 'slide') out.push(`${x.finger}-й палец скользит по ${str(x.from.string)} с ${x.from.fret}-го на ${x.to.fret}-й лад, не отрывая.`)
    else if (x.kind === 'move' && !d) out.push(`${x.finger}-й палец: с ${strFrom(x.from.string)} (${x.from.fret} лад) на ${strTo(x.to.string)}, ${x.to.fret} лад.`)
    else if (x.kind === 'lift') out.push(`${x.finger}-й палец убери.`)
    else if (x.kind === 'place') out.push(`${x.finger}-й палец поставь на ${strTo(x.to.string)}, ${x.to.fret} лад${x.to.barre ? ' — баре' : ''}.`)
  }
  if (m.length && m.every((x) => x.kind === 'stay')) out.push('Пальцы те же — меняется только бой.')
  else out.push('Переставляй все пальцы одновременно, а не по одному. Сначала медленно и без звука, потом с боем.')
  return out
})
const others = computed(() => props.chords.filter((c) => c !== props.chord && shapeOf(c)))
const listen = (c) => strum(c, { vol: 0.08 })
function listenMove() { strum(props.chord, { vol: 0.08 }); strum(to.value, { vol: 0.08, at: 1.2 }) }
const name = (c) => showName(c, props.h)
// Неправильный аккорд в песне: заменить везде в этой песне (только у тебя).
const fixing = ref(false), own = ref('')
const options = computed(() => fixOptions(props.chord))
const ownOk = computed(() => CHORD_RE.test(own.value.trim().replace(/^H/, 'B')))
const fix = (c) => { emit('fix', normalize(c.trim().replace(/^H/, 'B'))); fixing.value = false; own.value = '' }
</script>

<template>
  <div class="csheet-bg" @click.self="$emit('close')">
    <section class="csheet" role="dialog" aria-modal="true" :aria-label="`Аккорд ${name(chord)}`">
      <div class="grab" />
      <div class="cs-head">
        <div><h2>{{ name(chord) }}</h2><small>{{ kind.type }}{{ kind.mood ? ' · ' + kind.mood : '' }}</small></div>
        <button class="ib tap" aria-label="Закрыть" @click="$emit('close')">✕</button>
      </div>
      <div class="cs-body">
        <template v-if="shape">
          <ChordMorph :from="chord" />
          <p class="cs-notes">Ноты: {{ notes.join(' · ') }}<span v-if="isBarre(chord)" class="warn"> · с баре</span></p>
          <div class="cs-actions">
            <button class="ghost-btn tap" @click="listen(chord)">Послушать</button>
            <router-link class="ghost-btn tap" :to="{ path: `/check/${encodeURIComponent(chord)}`, query: { list: [chord, ...others].join(',') } }">Проверить на слух</router-link>
          </div>
          <ul class="cs-tips"><li v-for="t in tips" :key="t">{{ t }}</li></ul>
        </template>
        <p v-else class="prose">Для {{ name(chord) }} пока нет схемы.</p>
        <div v-if="fixable" class="cs-fix">
          <button class="ghost-btn tap" :aria-expanded="fixing" @click="fixing = !fixing">Аккорд неправильный? Заменить</button>
          <template v-if="fixing">
            <small>Заменится везде в этой песне, только у тебя.</small>
            <div class="chips"><button v-for="c in options" :key="c" class="chip tap" @click="fix(c)">{{ name(c) }}</button></div>
            <form class="cs-own" @submit.prevent="ownOk && fix(own)">
              <input v-model="own" class="inp" placeholder="Свой, например F#m7" aria-label="Свой аккорд" autocapitalize="characters" />
              <button class="ghost-btn tap" :disabled="!ownOk">Заменить</button>
            </form>
          </template>
        </div>

        <template v-if="shape && others.length">
          <h3>Переход {{ name(chord) }} → {{ name(to || '') }}</h3>
          <div class="chips"><button v-for="c in others" :key="c" class="chip tap" :class="{ on: c === to }" :aria-pressed="c === to" @click="to = c">{{ name(c) }}</button></div>
          <template v-if="to">
            <ChordMorph :from="chord" :to="to" :playing="playing" />
            <p class="cs-legend"><i class="lg stay" />не отрывай <i class="lg slide" />скользи <i class="lg move" />переставь</p>
            <div class="cs-actions">
              <button class="ghost-btn tap" :aria-pressed="playing" @click="playing = !playing">{{ playing ? 'Пауза' : 'Показать движение' }}</button>
              <button class="ghost-btn tap" @click="listenMove">Послушать переход</button>
              <router-link class="ghost-btn tap" :to="`/trainer/${encodeURIComponent(chord + ',' + to)}`">Тренажёр смены</router-link>
            </div>
            <ol class="cs-tips"><li v-for="s in steps" :key="s">{{ s }}</li></ol>
          </template>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.csheet-bg{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;animation:fade .2s}
.csheet{width:100%;max-height:88vh;display:flex;flex-direction:column;background:var(--bg);border-radius:22px 22px 0 0;padding:6px 16px 0;animation:up .36s var(--sheet)}
.cs-head{display:flex;justify-content:space-between;align-items:center;padding:4px 0 8px}
.cs-head h2{margin:0;font:700 30px var(--f-chord);color:var(--chord)}
.cs-head small{color:var(--mute);font-size:13px}
.cs-body{overflow:auto;display:flex;flex-direction:column;gap:12px;padding-bottom:calc(20px + env(safe-area-inset-bottom))}
.cs-body h3{margin:6px 0 0;font-size:17px}
.cs-notes{margin:0;text-align:center;color:var(--mute);font-size:14px}.cs-notes .warn{color:var(--warn)}
.cs-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.cs-actions>*{display:inline-flex;align-items:center}
.cs-tips{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.4}
.cs-legend{margin:0;text-align:center;font-size:12px;color:var(--mute);display:flex;gap:10px;justify-content:center;align-items:center}
.cs-fix{display:flex;flex-direction:column;gap:8px;align-items:center}.cs-fix small{color:var(--mute);font-size:12px}
.cs-own{display:flex;gap:8px;width:100%}.cs-own .inp{flex:1}
.lg{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:-6px}.lg.stay{background:var(--ok)}.lg.slide{background:var(--slide)}.lg.move{background:var(--chord)}
@keyframes up{from{transform:translateY(100%)}}@keyframes fade{from{opacity:0}}
@media (prefers-reduced-motion: reduce){.csheet,.csheet-bg{animation:none}}
</style>
