import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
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

// Системная «назад» на Android: шаг назад по экранам, а с первого экрана — выход из приложения.
if (Capacitor.isNativePlatform()) {
  CapApp.addListener('backButton', ({ canGoBack }) => (canGoBack ? router.back() : CapApp.exitApp()))
}
