<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getStrums } from '../lib/cache'
import { chordsIn, isBarre, substitute, toChordPro } from '../lib/chords'
import { toast } from '../lib/toast'
import { useLibrary } from '../stores/library'

const router = useRouter(), lib = useLibrary()
const raw = ref(''), title = ref(''), artist = ref(''), capo = ref(0), bpm = ref(''), strum = ref(''), lang = ref('ky'), source = ref('')
const strums = ref([]), saving = ref(false), error = ref('')
const ta = ref(null), titleEl = ref(null)
onMounted(async () => { setTimeout(() => ta.value?.focus({ preventScroll: true }), 460); try { strums.value = await getStrums() } catch (e) { console.warn(e) } })
const chords = computed(() => chordsIn(toChordPro(raw.value)))
const barre = computed(() => chords.value.map(substitute).filter(isBarre))
const SAMPLE = 'Куплет:\nEm          C\nТоолорго карап турам\nG            D\nШамал менен сүйлөшүп\nПрипев:\nEm     C      G     D\nАй-ай, ай-ай, жаным'
function shake(el) { el?.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 300 }); el?.focus() }
const q = computed(() => encodeURIComponent(`${artist.value} ${title.value} аккорды`.trim()))

async function save() {
  if (!chords.value.length) return shake(ta.value)
  if (!title.value.trim()) return shake(titleEl.value)
  saving.value = true; error.value = ''
  try {
    await lib.createOwn({ title: title.value.trim(), artist: artist.value.trim(), raw: raw.value, capo: +capo.value || 0, bpm: +bpm.value || null, strum: strum.value || null, language: lang.value, source_url: source.value.trim() })
    sessionStorage.setItem('st', 'want')
    toast(`«${title.value.trim()}» в «Хочу выучить»`)
    router.back()
  } catch (e) { error.value = e.message } finally { saving.value = false }
}
</script>

<template>
  <section class="view sheet">
    <div class="panel">
      <div class="grab" />
      <div class="body">
        <div class="appbar"><button class="txt-btn tap" style="color:var(--mute)" @click="router.back()">Отмена</button><div class="t" style="text-align:center"><h1 style="font-size:16px">Новая песня</h1></div><button class="txt-btn tap" :disabled="saving" @click="save">{{ saving ? '…' : 'Сохранить' }}</button></div>
        <div v-if="error" class="err-box">{{ error }}</div>
        <div class="fld"><label for="raw">Вставь текст с аккордами</label><textarea id="raw" ref="ta" v-model="raw" class="inp" spellcheck="false" placeholder="Скопируй с сайта аккордов и вставь сюда. Аккорды над словами или [Am] в строке." /></div>
        <div style="display:flex;gap:8px;align-items:center;justify-content:space-between">
          <div class="ok-line" :style="{ color: chords.length ? 'var(--ok)' : 'var(--mute)' }">{{ chords.length ? `✓ Понял ${chords.length} ${chords.length < 5 ? 'аккорда' : 'аккордов'} · ${barre.length ? 'баре: ' + barre.join(', ') : 'без баре'}` : 'Жду текст' }}</div>
          <button class="ghost-btn tap" @click="raw = SAMPLE">Вставить пример</button>
        </div>
        <TransitionGroup name="fade" tag="div" class="parsed"><span v-for="c in chords" :key="c" :class="{ barre: isBarre(substitute(c)) }">{{ c }}</span></TransitionGroup>
        <div class="grid2">
          <div class="fld"><label for="t">Название</label><input id="t" ref="titleEl" v-model="title" class="inp" placeholder="Например, Апам" /></div>
          <div class="fld"><label for="a">Исполнитель</label><input id="a" v-model="artist" class="inp" placeholder="Кто поёт" /></div>
        </div>
        <div class="grid3">
          <div class="fld"><label>Тональность</label><div class="inp auto"><b style="font-family:var(--f-chord);color:var(--chord)">{{ chords[0] || '—' }}</b><small>авто</small></div></div>
          <div class="fld"><label for="c">Капо</label><select id="c" v-model="capo" class="inp"><option v-for="n in 8" :key="n" :value="n - 1">{{ n - 1 }}</option></select></div>
          <div class="fld"><label for="b">Темп</label><input id="b" v-model="bpm" class="inp" inputmode="numeric" placeholder="90" /></div>
        </div>
        <div class="grid2">
          <div class="fld"><label for="s">Бой</label><select id="s" v-model="strum" class="inp"><option value="">Не выбран</option><option v-for="s in strums" :key="s.slug" :value="s.slug">{{ s.name }}</option></select></div>
          <div class="fld"><label for="l">Язык</label><select id="l" v-model="lang" class="inp"><option value="ky">Кыргызча</option><option value="ru">Русский</option><option value="en">Английский</option><option value="other">Другой</option></select></div>
        </div>
        <div class="fld"><label for="src">Источник (ссылка)</label><input id="src" v-model="source" class="inp" inputmode="url" placeholder="https://…" /></div>
        <div class="fld"><label>Найти на сайтах аккордов</label><div class="links">
          <a :href="`https://www.google.com/search?q=${q}+site%3Aamdm.ru`" target="_blank" rel="noopener">amdm.ru ↗</a>
          <a :href="`https://www.google.com/search?q=${q}+site%3Amychords.net`" target="_blank" rel="noopener">mychords ↗</a>
          <a :href="`https://www.google.com/search?q=${q}`" target="_blank" rel="noopener">Google ↗</a></div></div>
      </div>
    </div>
  </section>
</template>
