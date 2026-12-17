<script setup>
import StateBox from '../components/StateBox.vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { toast } from '../lib/toast'
import { useLibrary } from '../stores/library'

const route = useRoute(), router = useRouter(), lib = useLibrary()
const id = +route.params.id
const error = ref(''), picking = ref(false)
const set = computed(() => lib.sets.find((x) => x.id === id))
const name = ref('')
const syncName = () => { if (set.value && !name.value) name.value = set.value.name }
syncName()
const load = () => { error.value = ''; lib.loadSets().then(syncName).catch((e) => (error.value = e.message)) }
if (!lib.setsLoaded) load()

async function save(patch) { try { await lib.saveSet(id, patch) } catch (e) { toast(e.message) } }
const rename = () => { syncName(); if (name.value.trim() && name.value.trim() !== set.value.name) save({ name: name.value.trim() }) }
function move(i, d) { const ids = [...set.value.song_ids]; [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; save({ song_ids: ids }) }
const drop = (sid) => save({ song_ids: set.value.song_ids.filter((x) => x !== sid) })
const toggle = (sid) => (set.value.song_ids.includes(sid) ? drop(sid) : save({ song_ids: [...set.value.song_ids, sid] }))
async function remove() {
  if (!confirm(`Удалить сет-лист «${set.value.name}»? Сами песни останутся.`)) return
  try { await lib.deleteSet(id); toast('Сет-лист удалён'); router.back() } catch (e) { toast(e.message) }
}
function play() {
  const first = set.value.songs[0], e = lib.entry(first.id)
  router.push({ path: `/song/${first.id}/play`, query: { set: id, i: 0, shift: e?.transpose || 0, capo: e?.capo ?? 0 } })
}
</script>
<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button>
        <input v-if="set" v-model="name" class="title-inp" aria-label="Название сет-листа" @focus="syncName" @blur="rename" @keydown.enter="$event.target.blur()" />
        <h1 v-else>…</h1></div>
      <StateBox :loading="!lib.setsLoaded && !error" :error="error" :retry="load" />
      <div v-if="lib.setsLoaded && !set" class="empty"><b>Сет-лист не найден</b>Его удалили или ссылка неверная</div>
      <template v-if="set">
        <div class="list-plain">
          <div v-for="(s, i) in set.songs" :key="s.id" class="lrow set-row">
            <span class="num">{{ i + 1 }}</span>
            <router-link :to="`/song/${s.id}`" class="m"><b>{{ s.title }}</b><small>{{ [s.artist, s.key].filter(Boolean).join(' · ') }}</small></router-link>
            <button class="ib tap" :disabled="i === 0" aria-label="Выше" @click="move(i, -1)"><Icon name="up" /></button>
            <button class="ib tap" :disabled="i === set.songs.length - 1" aria-label="Ниже" @click="move(i, 1)"><Icon name="down" /></button>
            <button class="ib tap" aria-label="Убрать из сета" @click="drop(s.id)"><Icon name="close" /></button>
          </div>
          <div v-if="!set.songs.length" class="empty"><b>Сет пустой</b>Добавь песни из своих</div>
        </div>
        <button class="lrow tap" :aria-expanded="picking" @click="picking = !picking"><span class="ico"><Icon name="plus" /></span><span class="m"><b>{{ picking ? 'Готово' : 'Добавить песни' }}</b><small>из «Моих песен»</small></span></button>
        <div v-if="picking" class="list-plain">
          <button v-for="m in lib.my" :key="m.id" class="item pick tap" :class="{ on: set.song_ids.includes(m.song.id) }" :aria-pressed="set.song_ids.includes(m.song.id)" @click="toggle(m.song.id)">
            <span class="ck" /><span class="tx">{{ m.song.title }}<small> · {{ m.song.artist }}</small></span></button>
          <div v-if="!lib.my.length" class="empty">В «Моих песнях» пока ничего нет</div>
        </div>
        <button v-if="set.songs.length" class="cta tap" style="margin:4px 0 0" @click="play"><Icon name="play" />Играть сет</button>
        <button class="lbtn bad tap" @click="remove"><i>✕</i>Удалить сет-лист</button>
      </template>
    </div>
  </section>
</template>
