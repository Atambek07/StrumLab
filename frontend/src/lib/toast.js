import { reactive } from 'vue'

export const toastState = reactive({ text: '', id: 0 })
export function toast(text) {
  toastState.text = text
  toastState.id++
}
