<script setup>
import StateBox from '../components/StateBox.vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import { useLibrary } from '../stores/library'

const router = useRouter(), lib = useLibrary()
const error = ref(''), name = ref(''), adding = ref(false)
const load = () => { error.value = ''; lib.loadSets().catch((e) => (error.value = e.message)) }
load()
async function create() {
  if (!name.value.trim()) return
  try { const s = await lib.createSet(name.value.trim()); name.value = ''; adding.value = false; router.push(`/set/${s.id}`) } catch (e) { error.value = e.message }
}
const word = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'песня' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'песни' : 'песен')
</script>
<template>
  <section class="view">
    <div class="body">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><h1>Сет-листы</h1></div>
      <p class="prose">Песни подряд для посиделок: открываешь сет и играешь одну за другой.</p>
      <StateBox :loading="!lib.setsLoaded && !error" :error="error" :retry="load" />
      <form v-if="adding" class="box new-set" @submit.prevent="create">
        <input v-model="name" class="inp" placeholder="Например, Костёр в субботу" aria-label="Название сет-листа" autofocus />
        <button class="pb go tap" type="submit" :disabled="!name.trim()">Создать</button>
      </form>
      <button v-else class="lrow tap" @click="adding = true"><span class="ico"><Icon name="plus" /></span><span class="m"><b>Новый сет-лист</b></span></button>
      <div class="list">
        <router-link v-for="(s, i) in lib.sets" :key="s.id" :to="`/set/${s.id}`" class="lrow tap" :style="{ animationDelay: i * 35 + 'ms' }">
          <span class="ico"><Icon name="list" /></span><span class="m"><b>{{ s.name }}</b><small>{{ s.songs.length }} {{ word(s.songs.length) }}{{ s.songs.length ? ' · ' + s.songs.slice(0, 3).map((x) => x.title).join(', ') : '' }}</small></span><Icon name="chev" class="chev" />
        </router-link>
        <div v-if="lib.setsLoaded && !lib.sets.length && !adding" class="empty"><b>Пока нет сетов</b>Создай первый и добавь песни из своих</div>
      </div>
    </div>
  </section>
</template>
