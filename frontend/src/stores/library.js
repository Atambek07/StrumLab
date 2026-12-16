import { defineStore } from 'pinia'
import { api } from '../lib/api'

export const useLibrary = defineStore('library', {
  state: () => ({ my: [], loaded: false, loading: false, error: '' }),
  getters: {
    byStatus: (s) => (st) => s.my.filter((m) => m.status === st),
    counts: (s) => ({ want: 0, learn: 0, know: 0, ...Object.fromEntries(['want', 'learn', 'know'].map((k) => [k, s.my.filter((m) => m.status === k).length])) }),
    entry: (s) => (songId) => s.my.find((m) => m.song.id === songId) || null,
  },
  actions: {
    async load() {
      this.loading = true; this.error = ''
      try { this.my = await api('my/songs/'); this.loaded = true } catch (e) { this.error = e.message } finally { this.loading = false }
    },
    reset() { this.my = []; this.loaded = false },
    async setStatus(songId, status) {
      const row = await api('my/songs/', { method: 'POST', body: { song_id: songId, status } })
      const i = this.my.findIndex((m) => m.id === row.id)
      if (i >= 0) this.my.splice(i, 1, row); else this.my.unshift(row)
      return row
    },
    async createOwn(payload) {
      const song = await api('songs/', { method: 'POST', body: payload })
      await this.load()
      return song
    },
  },
})
