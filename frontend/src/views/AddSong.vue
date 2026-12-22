<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../lib/api'
import { forgetSong, getSong, getStrums } from '../lib/cache'
import { chordsIn, isBarre, substitute, toChordPro } from '../lib/chords'
import { fetchSong } from '../lib/fromsite'
import { toast } from '../lib/toast'
import { useLibrary } from '../stores/library'

// Один экран на «Новую песню» и «Изменить» (маршрут /song/:id/edit).
const route = useRoute(), router = useRouter(), lib = useLibrary()
const editId = route.params.id ? +route.params.id : null
const raw = ref(''), title = ref(''), artist = ref(''), capo = ref(0), bpm = ref(''), strum = ref(''), lang = ref('ky'), source = ref(''), strumSource = ref('suggested')
const strums = ref([]), saving = ref(false), error = ref(''), loading = ref(!!editId)
const ta = ref(null), titleEl = ref(null), link = ref(''), fetching = ref(false)

async function loadLink() {
  if (!link.value.trim() || fetching.value) return
  fetching.value = true; error.value = ''
  try {
    const s = await fetchSong(link.value)
    raw.value = s.text; title.value = s.title || title.value; artist.value = s.artist || artist.value; source.value = s.source_url
    lang.value = /[әғқұһі]/i.test(s.text) ? 'kk' : /[ңөү]/i.test(s.text) ? 'ky' : /[а-яё]/i.test(s.text) ? 'ru' : /[a-z]/i.test(s.text) ? 'en' : lang.value
    toast('Песня загружена: проверь и сохрани')
  } catch (e) { error.value = e.message } finally { fetching.value = false }
}

onMounted(async () => {
  try { strums.value = await getStrums() } catch (e) { console.warn('Бои не загрузились', e) }
  if (!editId) { setTimeout(() => ta.value?.focus({ preventScroll: true }), 460); return }
  try {
    const s = await getSong(editId, true)
    if (!s.is_own) { error.value = 'Эту песню нельзя изменить: она из общего каталога'; return }
    raw.value = s.text; title.value = s.title; artist.value = s.artist; capo.value = s.capo
    bpm.value = s.bpm || ''; strum.value = s.strum || ''; lang.value = s.language; source.value = s.source_url; strumSource.value = s.strum_source
  } catch (e) { error.value = e.message } finally { loading.value = false }
})
const chords = computed(() => chordsIn(toChordPro(raw.value)))
const barre = computed(() => chords.value.map(substitute).filter(isBarre))
const SAMPLE = 'Куплет:\nEm          C\nТоолорго карап турам\nG            D\nШамал менен сүйлөшүп\nПрипев:\nEm     C      G     D\nАй-ай, ай-ай, жаным'
function shake(el) { el?.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 300 }); el?.focus() }
const q = computed(() => encodeURIComponent(`${artist.value} ${title.value} аккорды`.trim()))

async function save() {
  if (!chords.value.length) return shake(ta.value)
  if (!title.value.trim()) return shake(titleEl.value)
  saving.value = true; error.value = ''
  const body = { title: title.value.trim(), artist: artist.value.trim(), raw: raw.value, capo: +capo.value || 0, bpm: +bpm.value || null, strum: strum.value || null, language: lang.value, source_url: source.value.trim(), strum_source: strumSource.value }
  try {
    if (editId) {
      await api(`songs/${editId}/`, { method: 'PATCH', body })
      forgetSong(editId); await lib.load(); toast('Песня сохранена')
    } else {
      await lib.createOwn(body)
      sessionStorage.setItem('st', 'want'); toast(`«${body.title}» в «Хочу выучить»`)
    }
    router.back()
  } catch (e) { error.value = e.message } finally { saving.value = false }
}
async function remove() {
  if (!confirm(`Удалить «${title.value}» насовсем? Текст, заметки и статус пропадут.`)) return
  try { await lib.deleteOwn(editId); forgetSong(editId); toast('Песня удалена'); router.replace('/') } catch (e) { error.value = e.message }
}
</script>

<template>
  <section class="view sheet">
    <div class="panel">
      <div class="grab" />
      <div class="body">
        <div class="appbar"><button class="txt-btn tap" style="color:var(--mute)" @click="router.back()">Отмена</button><div class="t" style="text-align:center"><h1 style="font-size:16px">{{ editId ? 'Изменить песню' : 'Новая песня' }}</h1></div><button class="txt-btn tap" :disabled="saving || loading" @click="save">{{ saving ? '…' : 'Сохранить' }}</button></div>
        <div v-if="error" class="err-box">{{ error }}</div>
        <div v-if="!editId" class="fld"><label for="link">Ссылка на песню с amdm.ru, mychords.net или guitarsongs.club</label>
          <div style="display:flex;gap:8px"><input id="link" v-model="link" class="inp" inputmode="url" placeholder="https://amdm.ru/akkordi/…" style="flex:1;min-width:0" @keydown.enter="loadLink" />
          <button class="ghost-btn tap" :disabled="fetching || !link.trim()" @click="loadLink">{{ fetching ? 'Гружу…' : 'Загрузить' }}</button></div></div>
        <div class="fld"><label for="raw">{{ editId ? 'Текст с аккордами' : 'Вставь текст с аккордами' }}</label><textarea id="raw" ref="ta" v-model="raw" class="inp" spellcheck="false" placeholder="Скопируй с сайта аккордов и вставь сюда. Аккорды над словами или [Am] в строке." /></div>
        <div style="display:flex;gap:8px;align-items:center;justify-content:space-between">
          <div class="ok-line" :style="{ color: chords.length ? 'var(--ok)' : 'var(--mute)' }">{{ chords.length ? `✓ Понял ${chords.length} ${chords.length < 5 ? 'аккорда' : 'аккордов'} · ${barre.length ? 'баре: ' + barre.join(', ') : 'без баре'}` : 'Жду текст' }}</div>
          <button v-if="!editId" class="ghost-btn tap" @click="raw = SAMPLE">Вставить пример</button>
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
          <div class="fld"><label for="ss">Откуда бой</label><select id="ss" v-model="strumSource" class="inp"><option value="source">Из источника</option><option value="suggested">Предложен</option><option value="verified">Проверено мной</option></select></div>
        </div>
        <div class="grid2">
          <div class="fld"><label for="l">Язык</label><select id="l" v-model="lang" class="inp"><option value="ky">Кыргызча</option><option value="kk">Қазақша</option><option value="ru">Русский</option><option value="en">Английский</option><option value="other">Другой</option></select></div>
          <div class="fld"><label for="src">Источник</label><input id="src" v-model="source" class="inp" inputmode="url" placeholder="https://…" /></div>
        </div>
        <div v-if="!editId" class="fld"><label>Найти на сайтах аккордов</label><div class="links">
          <a :href="`https://www.google.com/search?q=${q}+site%3Aamdm.ru`" target="_blank" rel="noopener">amdm.ru ↗</a>
          <a :href="`https://www.google.com/search?q=${q}+site%3Amychords.net`" target="_blank" rel="noopener">mychords ↗</a>
          <a :href="`https://www.google.com/search?q=${q}`" target="_blank" rel="noopener">Google ↗</a></div></div>
        
        <router-link v-if="!editId" to="/import" class="lrow tap"><span class="m"><b>Несколько песен сразу</b><small>Вставка пачкой в ChordPro или файл</small></span><span class="chev">›</span></router-link>
        <button v-if="editId && !loading && !error" class="lbtn bad tap" style="margin-top:8px" @click="remove"><i>✕</i>Удалить песню</button>
      </div>
    </div>
  </section>
</template>
