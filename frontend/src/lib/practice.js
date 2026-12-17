import { onBeforeUnmount, onMounted } from 'vue'
import { useProgress } from '../stores/progress'

// Считает время занятия, пока экран открыт и виден. Сон телефона и фон не засчитываются.
export function usePractice() {
  const p = useProgress()
  let acc = 0, last = 0, timer = 0
  const tick = () => {
    const now = performance.now()
    if (!document.hidden) acc += Math.min((now - last) / 1000, 10) // после сна интервал огромный — не верим ему
    last = now
    if (acc >= 30) { p.addPractice(Math.round(acc)); acc = 0 }
  }
  const flush = () => { tick(); if (acc >= 1) { p.addPractice(Math.round(acc)); acc = 0 } }
  // Телефон часто просто гасят или сворачивают: сохраняем накопленное сразу.
  const onHide = () => { if (document.hidden) flush(); else last = performance.now() }
  onMounted(() => { last = performance.now(); timer = setInterval(tick, 5000); document.addEventListener('visibilitychange', onHide) })
  onBeforeUnmount(() => { flush(); clearInterval(timer); document.removeEventListener('visibilitychange', onHide) })
}
