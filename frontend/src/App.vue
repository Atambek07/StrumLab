<script setup>
import { ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import IconSprite from './components/IconSprite.vue'
import Icon from './components/Icon.vue'
import { transition } from './router'
import { toast, toastState } from './lib/toast'
import { setVoicings } from './lib/chords'
import { useProgress } from './stores/progress'

const route = useRoute()
const p = useProgress()
const TABS = [['songs', '/', 'songs', 'Песни'], ['search', '/search', 'search', 'Поиск'], ['study', '/study', 'study', 'Учёба'], ['path', '/path', 'path', 'Путь']]

watchEffect(() => {
  setVoicings(p.settings.voicings)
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
const toastOn = ref(false)
let t = 0
watch(() => toastState.id, () => { toastOn.value = false; requestAnimationFrame(() => { toastOn.value = true }); clearTimeout(t); t = setTimeout(() => (toastOn.value = false), 2200) })
</script>

<template>
  <IconSprite />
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
