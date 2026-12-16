import { api } from './api'

let strums = null
export function getStrums() {
  strums ??= api('strums/').catch((e) => { strums = null; throw e })
  return strums
}
const songs = new Map()
export async function getSong(id, force = false) {
  if (!force && songs.has(+id)) return songs.get(+id)
  const s = await api(`songs/${id}/`)
  songs.set(+id, s)
  return s
}
export const forgetSong = (id) => songs.delete(+id)
