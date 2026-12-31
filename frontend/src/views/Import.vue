<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import SegControl from '../components/SegControl.vue'
import { api, LOCAL } from '../lib/api'
import { toast } from '../lib/toast'
import { useLibrary } from '../stores/library'
import { useProgress } from '../stores/progress'

// Вставка нескольких песен (ChordPro, {title: …} разделяет песни) или восстановление из файла экспорта.
const router = useRouter(), lib = useLibrary(), p = useProgress()
const text = ref(''), lang = ref('ky'), status = ref('want'), preview = ref(null), busy = ref(false), error = ref('')
const MAX_FILE = 2 * 1024 * 1024
const SAMPLE = '{title: Апам}\n{artist: Исполнитель}\n{capo: 2}\n{soc}\n[Am]Апа-[Dm]жан, [G]апа-[C]жан\n{eoc}\n\n{title: Жол}\nEm          C\nЖол узун, жол узун'

async function onFile(e) {
  const f = e.target.files?.[0]
  e.target.value = ''
  if (!f) return
  if (f.size > MAX_FILE) { error.value = 'Файл больше 2 МБ'; return }
  error.value = ''
  const content = await f.text()
  if (!f.name.toLowerCase().endsWith('.json')) { text.value = content; return check() }
  let data
  try { data = JSON.parse(content) } catch { error.value = 'Файл повреждён: это не JSON'; return }
  busy.value = true
  try {
    const r = await api('my/import/', { method: 'POST', body: { export: data } })
    if (LOCAL) p.mergeBackup(r.progress || {}, data.known_chords || [], r.ids || {})
    await Promise.all([lib.load(), LOCAL ? null : p.syncFromServer()])
    toast(`Восстановлено: песен ${r.created}, статусов ${r.statuses}`)
    router.back()
  } catch (err) { error.value = err.message } finally { busy.value = false }
}
async function check() {
  error.value = ''; busy.value = true
  try { preview.value = (await api('my/import/', { method: 'POST', body: { chordpro: text.value, dry_run: true } })).songs } catch (e) { error.value = e.message; preview.value = null } finally { busy.value = false }
}
async function run() {
  busy.value = true; error.value = ''
  try {
    const r = await api('my/import/', { method: 'POST', body: { chordpro: text.value, language: lang.value, status: status.value } })
    await lib.load()
    sessionStorage.setItem('st', status.value)
    toast(r.created ? `Добавлено песен: ${r.created}` : 'Нечего добавлять')
    if (r.created) router.back(); else preview.value = r.songs
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
const ok = () => (preview.value || []).filter((s) => !s.error).length
</script>

<template>
  <section class="view sheet">
    <div class="panel">
      <div class="grab" />
      <div class="body">
        <div class="appbar"><button class="txt-btn tap" style="color:var(--mute)" @click="router.back()">Отмена</button><div class="t" style="text-align:center"><h1 style="font-size:16px">Импорт песен</h1></div><span style="width:60px" /></div>
        <div v-if="error" class="err-box">{{ error }}</div>
        <label class="lrow tap" style="cursor:pointer"><span class="m"><b>Выбрать файл</b><small>.json — резервная копия StrumLab; .cho, .pro, .txt — песни в ChordPro</small></span><span class="chev">›</span>
          <input type="file" accept=".json,.cho,.chopro,.chordpro,.pro,.txt" hidden @change="onFile" /></label>
        <div class="fld"><label for="batch">Или вставь несколько песен</label>
          <textarea id="batch" v-model="text" class="inp" spellcheck="false" placeholder="Каждая песня начинается со строки {title: Название}. Можно {artist: …}, {capo: 2}, {soc} … {eoc} для припева." @input="preview = null" /></div>
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="prose">ChordPro или аккорды над словами</span><button class="ghost-btn tap" @click="text = SAMPLE; check()">Пример</button></div>
        <div class="grid2">
          <div class="fld"><label for="lang">Язык</label><select id="lang" v-model="lang" class="inp"><option value="ky">Кыргызча</option><option value="kk">Қазақша</option><option value="ru">Русский</option><option value="en">Английский</option><option value="other">Другой</option></select></div>
          <div class="fld"><label>Положить в</label><SegControl v-model="status" :options="[{ value: 'want', label: 'Хочу' }, { value: 'learn', label: 'Учу' }, { value: 'know', label: 'Умею' }]" label="Статус" /></div>
        </div>
        <div v-if="preview" class="list-plain">
          <div v-for="(s, i) in preview" :key="i" class="lrow" :class="{ done: !s.error }">
            <span class="m"><b>{{ s.title || 'Без названия' }}</b><small :style="s.error ? 'color:var(--warn)' : ''">{{ s.error || [s.artist, s.chords.join(' ')].filter(Boolean).join(' · ') }}</small></span>
          </div>
        </div>
        <button v-if="!preview" class="cta tap" :disabled="busy || !text.trim()" style="margin:4px 0 0" @click="check">{{ busy ? '…' : 'Проверить' }}</button>
        <button v-else class="cta tap" :disabled="busy || !ok()" style="margin:4px 0 0" @click="run">{{ busy ? '…' : ok() ? `Добавить ${ok()}` : 'Нечего добавлять' }}</button>
      </div>
    </div>
  </section>
</template>
