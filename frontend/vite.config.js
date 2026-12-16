import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// В продакшене Vue отдаёт Django (WhiteNoise) из /static/, в разработке — Vite с прокси на Django.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/static/' : '/',
  plugins: [vue()],
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/admin': 'http://127.0.0.1:8000' } },
  test: { environment: 'jsdom' },
}))
