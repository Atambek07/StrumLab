<script>
import { ref as keepRef } from 'vue'
// Запрос, фильтры, результаты и прокрутка живут дольше экрана: «назад» из песни возвращает поиск как был.
const kept = { q: keepRef(''), f: keepRef({ popular: true, lang: '', no_barre: false, my_chords: false, easy: false }), res: keepRef([]), top: 0 }
</script>

<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import SongCard from '../components/SongCard.vue'
import { api } from '../lib/api'
import { toast } from '../lib/toast'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'
import { showName } from '../lib/chords'

const router = useRouter(), auth = useAuth(), lib = useLibrary(), p = useProgress()
const q = kept.q, f = kept.f, res = kept.res
const loading = ref(false), error = ref(''), listEl = ref(null)
const CHIPS = [['no_barre', 'Без баре', 'ok'], ['my_chords', 'Мои аккорды'], ['easy', 'Легко']]
const LANGS = [['ky', 'Кыргызские'], ['kk', 'Казахские'], ['ru', 'Русские'], ['en', 'Английские']]
let t = 0, seq = 0

async function run() {
  const my = ++seq
  const params = new URLSearchParams({ limit: '500' })  // каталог больше страницы API (50)
  if (q.value.trim()) params.set('q', q.value.trim())
  else if (f.value.popular) params.set('popular', '1')
  if (f.value.lang) params.set('lang', f.value.lang)
  if (f.value.no_barre) params.set('no_barre', '1')
  if (f.value.my_chords) params.set('my_chords', '1')
  if (f.value.easy) params.set('level', 'easy')
  loading.value = true; error.value = ''
  try {
    const data = await api('songs/?' + params)
    if (my === seq) res.value = data.results
  } catch (e) { if (my === seq) error.value = e.message } finally { if (my === seq) loading.value = false }
}
watch([q, f], () => { clearTimeout(t); t = setTimeout(run, 250) }, { deep: true, immediate: true })
onMounted(() => nextTick(() => { if (listEl.value) listEl.value.scrollTop = kept.top }))
onBeforeUnmount(() => { clearTimeout(t); kept.top = listEl.value?.scrollTop || 0 })
const head = computed(() => (q.value.trim() ? 'Результаты' : f.value.popular ? 'Популярные для пения' : 'Каталог'))
const word = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'песня' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'песни' : 'песен')

async function add(s) {
  if (!auth.user) return router.push('/login')
  try { await lib.setStatus(s.id, 'want'); s.my_status = 'want'; toast(`«${s.title}» в «Хочу выучить»`) } catch (e) { toast(e.message) }
}
</script>

<template>
  <section class="view tabbed">
    <div class="body">
      <div class="appbar"><h1>Поиск</h1></div>
      <label class="search on"><Icon name="search" /><input v-model="q" placeholder="Название или исполнитель" autocomplete="off" aria-label="Поиск песни" /><button v-if="q" class="x tap" @click.prevent="q = ''">Очистить</button></label>
      <div class="chips">
        <button class="chip tap" :class="{ on: f.popular }" :aria-pressed="f.popular" @click="f.popular = !f.popular">Популярные</button>
        <button v-for="[k, label] in LANGS" :key="k" class="chip tap" :class="{ on: f.lang === k }" :aria-pressed="f.lang === k" @click="f.lang = f.lang === k ? '' : k">{{ label }}</button>
        <button v-for="[k, label, tone] in CHIPS" :key="k" class="chip tap" :class="[tone, { on: f[k] }]" :aria-pressed="f[k]" @click="f[k] = !f[k]">{{ label }}</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:15px">{{ head }}</b><span class="count">{{ loading ? 'ищу…' : `${res.length} ${word(res.length)}` }}</span></div>
      <StateBox :error="error" :retry="run" />
      <div ref="listEl" class="list">
        <div v-for="s in res" :key="s.id" class="card tap" role="link" tabindex="0" @click="router.push(`/song/${s.id}`)" @keydown.enter="router.push(`/song/${s.id}`)">
          <SongCard :song="s" :highlight="q.trim()" />
          <div v-if="s.my_status" class="key">{{ showName(s.key || '?', p.settings.h) }}</div>
          <button v-else class="add tap" aria-label="Добавить в мои" @click.stop="add(s)"><Icon name="plus" /></button>
        </div>
        <div v-if="!loading && !res.length && !error" class="empty"><b>Ничего не нашлось</b>Сними фильтры или добавь песню сам через «+» на главной</div>
        <p v-if="res.some((s) => s.is_popular)" class="prose" style="padding:6px 2px">Аккорды популярных песен — примерный подбор. Перед игрой сверь с источником.</p>
      </div>
    </div>
  </section>
</template>
