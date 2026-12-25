<script setup>
import { computed, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import IconSprite from './components/IconSprite.vue'
import Icon from './components/Icon.vue'
import { transition } from './router'
import { toast, toastState } from './lib/toast'
import { setVoicings } from './lib/chords'
import { setDrum } from './lib/audio'
import { useProgress } from './stores/progress'
import { useLibrary } from './stores/library'
import { ROAD } from './content/learning'
import { autoRoad, currentStage, weekDays, weekSeconds } from './lib/path'

const route = useRoute()
const p = useProgress()
const TABS = [['songs', '/', 'songs', 'Песни'], ['search', '/search', 'search', 'Поиск'], ['study', '/study', 'study', 'Учёба'], ['path', '/path', 'path', 'Путь']]

watchEffect(() => {
  setVoicings(p.settings.voicings)
  setDrum(p.settings.drum)
  document.documentElement.dataset.theme = p.settings.theme
  document.documentElement.style.setProperty('--lyr', p.settings.font + 'px')
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.settings.theme === 'light' ? '#faf6f0' : '#14100d')
})

// Подсказки про звук: один раз за всё время.
const once = (key, text) => { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); toast(text) }
window.addEventListener('strumlab:sound', () => {
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.audioSession) once('hint.silent', 'Нет звука? Выключи беззвучный режим: переключатель сбоку iPhone')
})
window.addEventListener('strumlab:nosound', () => toast('Этот браузер не умеет играть звук. Открой в Chrome или Safari'))
// «Путь»: автоотметки, поздравления с этапом и недельной целью — где бы ни случилось событие.
const lib = useLibrary()
watch(() => autoRoad({ known: p.known, lessons: p.lessons, knowCount: lib.counts.know }), (ids) => p.addRoad(ids), { immediate: true })
let settled = false
setTimeout(() => (settled = true), 3000) // первая синхронизация после входа не должна сыпать поздравлениями
const stage = computed(() => currentStage(ROAD, p.road))
watch(stage, (n, o) => { if (settled && n > o) toast(`Этап «${ROAD[o].n}» пройден! Дальше: «${ROAD[n].n}»`) })
watch(() => weekSeconds(p.practice), (n, o) => {
  const g = (p.settings.weekGoal || 60) * 60
  if (settled && o < g && n >= g) once('goal.' + weekDays()[0], `Цель недели выполнена: ${p.settings.weekGoal || 60} мин!`)
})
const online = ref(navigator.onLine)
window.addEventListener('online', () => { online.value = true; toast('Интернет снова есть') })
window.addEventListener('offline', () => (online.value = false))
const toastOn = ref(false)
let t = 0
watch(() => toastState.id, () => { toastOn.value = false; requestAnimationFrame(() => { toastOn.value = true }); clearTimeout(t); t = setTimeout(() => (toastOn.value = false), 2200) })
</script>

<template>
  <IconSprite />
  <transition name="fade"><div v-if="!online" class="offline" role="status">Нет интернета — изменения не сохранятся, пока связь не вернётся</div></transition>
  <div class="stage">
    <router-view v-slot="{ Component, route: r }">
      <transition :name="transition">
        <component :is="Component" :key="r.path" />
      </transition>
    </router-view>
  </div>
  <transition name="tabbar"><nav v-show="route.meta.tab" class="tabbar" aria-label="Разделы">
    <router-link v-for="[id, to, icon, label] in TABS" :key="id" :to="to" class="tab tap" :class="{ on: route.meta.tab === id }"
      :aria-current="route.meta.tab === id ? 'page' : null">
      <Icon :name="icon" />{{ label }}
    </router-link>
  </nav></transition>
  <transition name="toast"><div v-if="toastOn" class="toast" role="status"><i>✓</i><span>{{ toastState.text }}</span></div></transition>
</template>
