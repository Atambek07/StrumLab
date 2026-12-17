import { defineStore } from 'pinia'
import { api } from '../lib/api'

export const useLibrary = defineStore('library', {
  state: () => ({ my: [], loaded: false, loading: false, error: '', sets: [], setsLoaded: false }),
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
    reset() { this.my = []; this.loaded = false; this.sets = []; this.setsLoaded = false },
    async loadSets() { this.sets = await api('my/setlists/'); this.setsLoaded = true },
    async createSet(name, songIds = []) {
      const set = await api('my/setlists/', { method: 'POST', body: { name, song_ids: songIds } })
      this.sets.unshift(set)
      return set
    },
    async saveSet(id, patch) {
      const set = await api(`my/setlists/${id}/`, { method: 'PATCH', body: patch })
      const i = this.sets.findIndex((x) => x.id === id)
      if (i >= 0) this.sets.splice(i, 1, set); else this.sets.unshift(set)
      return set
    },
    async deleteSet(id) { await api(`my/setlists/${id}/`, { method: 'DELETE' }); this.sets = this.sets.filter((x) => x.id !== id) },
    async addToSet(id, songId) {
      const set = this.sets.find((x) => x.id === id)
      if (set.song_ids.includes(songId)) return set
      return this.saveSet(id, { song_ids: [...set.song_ids, songId] })
    },
    async setStatus(songId, status) {
      const row = await api('my/songs/', { method: 'POST', body: { song_id: songId, status } })
      const i = this.my.findIndex((m) => m.id === row.id)
      if (i >= 0) this.my.splice(i, 1, row); else this.my.unshift(row)
      return row
    },
    async update(entryId, patch) {
      const row = await api(`my/songs/${entryId}/`, { method: 'PATCH', body: patch })
      const i = this.my.findIndex((m) => m.id === row.id)
      if (i >= 0) this.my.splice(i, 1, row)
      return row
    },
    async remove(entryId) {
      await api(`my/songs/${entryId}/`, { method: 'DELETE' })
      this.my = this.my.filter((m) => m.id !== entryId)
    },
    async deleteOwn(songId) {
      await api(`songs/${songId}/`, { method: 'DELETE' })
      this.my = this.my.filter((m) => m.song.id !== songId)
    },
    async createOwn(payload) {
      const song = await api('songs/', { method: 'POST', body: payload })
      await this.load()
      return song
    },
  },
})
