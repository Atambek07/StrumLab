<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChordDiagram from '../components/ChordDiagram.vue'
import Icon from '../components/Icon.vue'
import LyricsView from '../components/LyricsView.vue'
import StrumRow from '../components/StrumRow.vue'
import { api } from '../lib/api'
import { getStrums } from '../lib/cache'
import { toast } from '../lib/toast'
import { useAuth } from '../stores/auth'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

// Открывается по ссылке без входа: только аккорды по частям и бой.
const route = useRoute(), router = useRouter(), auth = useAuth(), lib = useLibrary(), p = useProgress()
const token = route.params.token
const s = ref(null), strum = ref(null), error = ref(''), busy = ref(false)
const loading = ref(true)
const load = () => {
  error.value = ''; loading.value = true
  api(`share/${token}/`).then(async (d) => { s.value = d; document.title = `${d.title}: аккорды — StrumLab`; if (d.strum) strum.value = (await getStrums().catch(() => [])).find((x) => x.slug === d.strum) || null })
    .catch((e) => (error.value = e.message)).finally(() => (loading.value = false))
}
load()
const chords = computed(() => s.value?.chords || [])
async function copy() {
  if (!auth.user) return router.push('/login')
  busy.value = true
  try {
    const { id } = await api(`share/${token}/copy/`, { method: 'POST' })
    await lib.load(); toast('Песня в «Хочу выучить»'); router.push(`/song/${id}`)
  } catch (e) { toast(e.message) } finally { busy.value = false }
}
</script>
<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><router-link to="/" class="ib tap" aria-label="На главную"><Icon name="songs" /></router-link><div class="t"><h1>{{ s?.title || 'StrumLab' }}</h1><div>{{ s?.artist || 'гитарный песенник' }}</div></div></div>
      <StateBox :loading="loading" :error="error" :retry="error.includes('не найдена') ? null : load" />
      <template v-if="s">
        <div class="meta">
          <div><small>Тон</small><b class="c">{{ s.key || '—' }}</b></div><div><small>Капо</small><b>{{ s.capo }}</b></div>
          <div><small>Бой</small><b style="font-size:12px;font-family:var(--f-ui)">{{ strum?.name.toLowerCase() || '—' }}</b></div><div><small>Темп</small><b>{{ s.bpm || strum?.default_bpm || '—' }}</b></div>
        </div>
        <div class="cds" style="flex-wrap:wrap"><ChordDiagram v-for="c in chords" :key="c" :name="c" :h="p.settings.h" /></div>
        <StrumRow v-if="strum" :pattern="strum.steps" />
        <div class="box"><h5>Аккорды по частям</h5><LyricsView :text="s.text" :h="p.settings.h" /></div>
        <p class="prose">Здесь только аккорды и бой. Текст песни найди в источнике и пой по аккордам.</p>
        <button class="cta tap" style="margin:0" :disabled="busy" @click="copy"><Icon name="plus" />{{ auth.user ? 'Добавить себе' : 'Войти и добавить себе' }}</button>
      </template>
    </div>
  </section>
</template>
