<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { ROAD } from '../content/learning'
import { goPath } from '../lib/go'
import { toast } from '../lib/toast'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

const router = useRouter(), p = useProgress(), lib = useLibrary()
const cur = computed(() => { const i = ROAD.findIndex((st) => st.items.some(([id]) => !p.road.includes(id))); return i < 0 ? ROAD.length - 1 : i })
const all = ROAD.flatMap((s) => s.items)
const pct = computed(() => Math.round((all.filter(([id]) => p.road.includes(id)).length / all.length) * 100))
const today = computed(() => { const t = ROAD[cur.value].items.filter(([id, , g]) => !p.road.includes(id) && g).slice(0, 3); return t.length ? t : [['', 'Повтори любимую песню', 'tab:songs']] })
const days = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дня' : 'дней'}`
const kindOf = (g) => (g.startsWith('trainer') ? ['timer', '1 минута'] : g.startsWith('lesson') ? ['study', 'урок'] : g.startsWith('strum') ? ['strum', '3 минуты с метрономом'] : ['songs', 'сыграй целиком'])
const barW = ref(0)
onMounted(() => nextTick(() => requestAnimationFrame(() => (barW.value = pct.value))))
function toggle(id) {
  const was = cur.value
  p.toggle('road', id)
  barW.value = pct.value
  if (cur.value > was) toast(`Этап «${ROAD[was].n}» пройден!`)
}
function openStatus(st) { sessionStorage.setItem('st', st); router.push('/') }
</script>
<template>
  <section class="view tabbed">
    <div class="body scroll">
      <div class="appbar"><h1>Мой путь</h1><span class="pill streak"><Icon name="flame" />{{ days(p.streak.n) }}</span></div>
      <div class="lvl"><small>Этап {{ cur + 1 }} из {{ ROAD.length }}</small><b>{{ ROAD[cur].n }}</b><span style="font-size:14px;color:var(--mute)">{{ ROAD[cur].d }}</span><div class="bar"><i :style="{ width: barW + '%' }" /></div></div>
      <div class="stats3">
        <button v-for="[k, t, c] in [['know', 'Умею', 'ok'], ['learn', 'Учу', 'accent'], ['want', 'Хочу', 'ink']]" :key="k" class="tap" @click="openStatus(k)"><b :style="{ color: `var(--${c})` }">{{ lib.counts[k] }}</b><span>{{ t }}</span></button>
      </div>
      <div class="sec-h">Сегодня</div>
      <div class="list-plain">
        <router-link v-for="[id, t, g] in today" :key="id + t" :to="goPath(g)" class="lrow tap"><span class="ico" style="background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)"><Icon :name="kindOf(g)[0]" /></span><span class="m"><b>{{ t }}</b><small>{{ kindOf(g)[1] }}</small></span><Icon name="chev" class="chev" /></router-link>
      </div>
      <div class="sec-h">Дорога <span>{{ pct }}%</span></div>
      <div class="road">
        <div v-for="(st, i) in ROAD" :key="st.n" class="rstage" :class="{ done: st.items.every(([id]) => p.road.includes(id)), cur: i === cur, lock: i > cur + 1 }" :style="{ animation: `rise .34s ${80 + i * 40}ms var(--ease) backwards` }">
          <span class="dot">{{ st.items.every(([id]) => p.road.includes(id)) ? '✓' : i + 1 }}</span>
          <div class="hd"><h4>{{ st.n }}</h4><small>{{ st.items.filter(([id]) => p.road.includes(id)).length }}/{{ st.items.length }}</small></div>
          <p>{{ st.d }}</p>
          <div class="bar"><i :style="{ width: (st.items.filter(([id]) => p.road.includes(id)).length / st.items.length) * 100 + '%' }" /></div>
          <div v-if="i === cur || i === cur + 1" class="items">
            <div v-for="[id, t, g] in st.items" :key="id" class="item" :class="{ on: p.road.includes(id) }">
              <button class="ck tap" :aria-pressed="p.road.includes(id)" :aria-label="t + ': отметить'" @click="toggle(id)" />
              <span class="tx">{{ t }}</span>
              <router-link v-if="g" :to="goPath(g)" class="open tap">Открыть</router-link>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
