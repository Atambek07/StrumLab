import { ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

export const transition = ref('fade')

const routes = [
  { path: '/', component: () => import('./views/MySongs.vue'), meta: { title: 'Мои песни', tab: 'songs', depth: 0 } },
  { path: '/search', component: () => import('./views/Search.vue'), meta: { title: 'Поиск', tab: 'search', depth: 0 } },
  { path: '/study', component: () => import('./views/Study.vue'), meta: { title: 'Учёба', tab: 'study', depth: 0 } },
  { path: '/path', component: () => import('./views/Path.vue'), meta: { title: 'Мой путь', tab: 'path', depth: 0 } },
  { path: '/song/:id', component: () => import('./views/Song.vue'), meta: { title: 'Песня', depth: 1 } },
  { path: '/song/:id/learn', component: () => import('./views/Learn.vue'), meta: { title: 'Учить по частям', depth: 2 } },
  { path: '/song/:id/play', component: () => import('./views/Play.vue'), meta: { title: 'Режим игры', depth: 2, modal: true } },
  { path: '/add', component: () => import('./views/AddSong.vue'), meta: { title: 'Новая песня', depth: 3, sheet: true } },
  { path: '/import', component: () => import('./views/Import.vue'), meta: { title: 'Импорт', depth: 3, sheet: true } },
  { path: '/song/:id/edit', component: () => import('./views/AddSong.vue'), meta: { title: 'Изменить песню', depth: 3, sheet: true } },
  { path: '/login', component: () => import('./views/Login.vue'), meta: { title: 'Вход', depth: 3, sheet: true } },
  { path: '/strums', component: () => import('./views/Strums.vue'), meta: { title: 'Бои и переборы', depth: 1 } },
  { path: '/strum/:slug', component: () => import('./views/Strum.vue'), meta: { title: 'Бой', depth: 2 } },
  { path: '/chords', component: () => import('./views/Chords.vue'), meta: { title: 'Аккорды', depth: 1 } },
  { path: '/lessons/:kind', component: () => import('./views/Lessons.vue'), meta: { title: 'Уроки', depth: 1 } },
  { path: '/lesson/:id', component: () => import('./views/Lesson.vue'), meta: { title: 'Урок', depth: 2 } },
  { path: '/tuner', component: () => import('./views/Tuner.vue'), meta: { title: 'Тюнер', depth: 2 } },
  { path: '/check/:chord?', component: () => import('./views/Check.vue'), meta: { title: 'Проверка на слух', depth: 2 } },
  { path: '/trainer/:pair', component: () => import('./views/Trainer.vue'), meta: { title: 'Тренажёр', depth: 2 } },
  { path: '/sets', component: () => import('./views/Setlists.vue'), meta: { title: 'Сет-листы', depth: 1 } },
  { path: '/set/:id', component: () => import('./views/Setlist.vue'), meta: { title: 'Сет-лист', depth: 2 } },
  { path: '/s/:token', component: () => import('./views/Shared.vue'), meta: { title: 'Аккорды по ссылке', depth: 1 } },
  { path: '/cheat', component: () => import('./views/Cheat.vue'), meta: { title: 'Шпаргалка', depth: 1 } },
  { path: '/settings', component: () => import('./views/Settings.vue'), meta: { title: 'Настройки', depth: 1 } },
  { path: '/:rest(.*)*', redirect: '/' },
]

export const router = createRouter({ history: createWebHistory(), routes })

// Заголовок вкладки по экрану (экраны песни уточняют его названием песни сами).
router.afterEach((to) => { document.title = to.meta.title ? `${to.meta.title} — StrumLab` : 'StrumLab — гитарный песенник' })

// Анимация перехода по «глубине» экрана: вкладки — fade, вглубь — push, назад — pop, шторка и режим игры — свои.
router.beforeEach((to, from) => {
  if (!from.matched.length) transition.value = 'none'
  else if (to.meta.sheet || from.meta.sheet) transition.value = 'sheet'
  else if (to.meta.modal || from.meta.modal) transition.value = 'zoom'
  else if (to.meta.depth > from.meta.depth) transition.value = 'push'
  else if (to.meta.depth < from.meta.depth) transition.value = 'pop'
  else transition.value = to.meta.tab ? 'fade' : 'push'
})
