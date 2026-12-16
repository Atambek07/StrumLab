import { defineStore } from 'pinia'
import { api } from '../lib/api'

export const useAuth = defineStore('auth', {
  state: () => ({ user: null, ready: false }),
  actions: {
    async init() {
      try { this.user = (await api('auth/me/')).user } catch (e) { console.warn('Не удалось проверить вход', e) }
      this.ready = true
    },
    async login(username, password) { this.user = (await api('auth/login/', { method: 'POST', body: { username, password } })).user },
    async register(username, password) { this.user = (await api('auth/register/', { method: 'POST', body: { username, password } })).user },
    async logout() { await api('auth/logout/', { method: 'POST' }); this.user = null },
  },
})
