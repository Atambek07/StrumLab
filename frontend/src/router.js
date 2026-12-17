import { ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

export const transition = ref('fade')

const routes = [
  { path: '/', component: () => import('./views/MySongs.vue'), meta: { tab: 'songs', depth: 0 } },
  { path: '/search', component: () => import('./views/Search.vue'), meta: { tab: 'search', depth: 0 } },
  { path: '/study', component: () => import('./views/Study.vue'), meta: { tab: 'study', depth: 0 } },
  { path: '/path', component: () => import('./views/Path.vue'), meta: { tab: 'path', depth: 0 } },
  { path: '/song/:id', component: () => import('./views/Song.vue'), meta: { depth: 1 } },
  { path: '/song/:id/play', component: () => import('./views/Play.vue'), meta: { depth: 2, modal: true } },
  { path: '/add', component: () => import('./views/AddSong.vue'), meta: { depth: 3, sheet: true } },
  { path: '/import', component: () => import('./views/Import.vue'), meta: { depth: 3, sheet: true } },
  { path: '/song/:id/edit', component: () => import('./views/AddSong.vue'), meta: { depth: 3, sheet: true } },
  { path: '/login', component: () => import('./views/Login.vue'), meta: { depth: 3, sheet: true } },
  { path: '/strums', component: () => import('./views/Strums.vue'), meta: { depth: 1 } },
  { path: '/strum/:slug', component: () => import('./views/Strum.vue'), meta: { depth: 2 } },
  { path: '/chords', component: () => import('./views/Chords.vue'), meta: { depth: 1 } },
  { path: '/lessons/:kind', component: () => import('./views/Lessons.vue'), meta: { depth: 1 } },
  { path: '/lesson/:id', component: () => import('./views/Lesson.vue'), meta: { depth: 2 } },
  { path: '/trainer/:pair', component: () => import('./views/Trainer.vue'), meta: { depth: 2 } },
  { path: '/sets', component: () => import('./views/Setlists.vue'), meta: { depth: 1 } },
  { path: '/set/:id', component: () => import('./views/Setlist.vue'), meta: { depth: 2 } },
  { path: '/s/:token', component: () => import('./views/Shared.vue'), meta: { depth: 1 } },
  { path: '/settings', component: () => import('./views/Settings.vue'), meta: { depth: 1 } },
  { path: '/:rest(.*)*', redirect: '/' },
]

export const router = createRouter({ history: createWebHistory(), routes })

// Анимация перехода по «глубине» экрана: вкладки — fade, вглубь — push, назад — pop, шторка и режим игры — свои.
router.beforeEach((to, from) => {
  if (!from.matched.length) transition.value = 'none'
  else if (to.meta.sheet || from.meta.sheet) transition.value = 'sheet'
  else if (to.meta.modal || from.meta.modal) transition.value = 'zoom'
  else if (to.meta.depth > from.meta.depth) transition.value = 'push'
  else if (to.meta.depth < from.meta.depth) transition.value = 'pop'
  else transition.value = to.meta.tab ? 'fade' : 'push'
})
