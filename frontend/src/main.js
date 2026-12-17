import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { LOCAL } from './lib/api'
import { useAuth } from './stores/auth'
import { useLibrary } from './stores/library'
import { useProgress } from './stores/progress'
import './styles/app.css'

const app = createApp(App).use(createPinia()).use(router)
const auth = useAuth()
const progress = useProgress()
progress.touch()
auth.init().then(() => {
  if (auth.user) { useLibrary().load(); if (!LOCAL) progress.syncFromServer() }
})
app.mount('#app')
