// Игра без рук: педаль (клавиши), пульт для селфи (кнопки громкости в APK) и кивок перед фронтальной камерой.
import { Capacitor, registerPlugin } from '@capacitor/core'

// Bluetooth-педали для нот шлют PageDown/PageUp или стрелки; пробел и Enter — как обычная клавиатура.
const NEXT = ['PageDown', 'ArrowDown', 'ArrowRight', ' ', 'Enter'], PREV = ['PageUp', 'ArrowUp', 'ArrowLeft']
export const pageKey = (key) => (NEXT.includes(key) ? 'next' : PREV.includes(key) ? 'prev' : null)

// Кнопки громкости ловит MainActivity, пока включено (PageKeysPlugin.java). Вне APK — ничего не делаем.
const PageKeys = registerPlugin('PageKeys')
export async function volumeKeys(on, onPage) {
  if (!Capacitor.isNativePlatform()) return () => {}
  await PageKeys.set({ on })
  if (!on) return () => {}
  const h = await PageKeys.addListener('page', () => onPage('next'))
  return () => { h.remove(); PageKeys.set({ on: false }).catch((e) => console.warn('Громкость не отпустил', e)) }
}

// Движение в кадре: средняя разница яркости двух кадров в зоне головы (верхние 55 %, середина по ширине).
export function motion(prev, cur, w, h) {
  let s = 0, n = 0
  for (let y = 0; y < Math.floor(h * 0.55); y++) {
    for (let x = Math.floor(w * 0.2); x < Math.ceil(w * 0.8); x++) {
      const i = (y * w + x) * 4
      s += Math.abs(cur[i] + cur[i + 1] + cur[i + 2] - prev[i] - prev[i + 1] - prev[i + 2]); n++
    }
  }
  return n ? s / n / 3 : 0
}
// Кивок — короткий всплеск движения (1–6 кадров по 0.1 с) намного выше фона, после которого снова покой.
// shortcut: порог 10 подобран по шуму камеры эмулятора (до 7.4), на живых телефонах не откалиброван — если не ловит, снижать min.
// Долгое движение (качаешь головой, пока поёшь) не кивок. После кивка пауза, чтобы не листать дважды.
export function nodGate({ ratio = 3.5, min = 10, cooldown = 1200 } = {}) {
  let base = 2, hot = 0, last = -Infinity
  return (score, now) => {
    const burst = score > Math.max(min, base * ratio)
    base = base * (burst ? 0.97 : 0.9) + score * (burst ? 0.03 : 0.1) // к долгому движению фон привыкает
    if (burst) { hot++; return false }
    const was = hot; hot = 0
    if (was >= 1 && was <= 6 && now - last > cooldown) { last = now; return true }
    return false
  }
}

// video — элемент на экране: видео вне страницы Chrome обновляет редко, и кивки теряются.
export async function nodWatch(onNod, video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Камера недоступна')
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 160, height: 120 }, audio: false })
  } catch (e) {
    throw new Error(e.name === 'NotAllowedError' ? 'Нет доступа к камере. Разреши её для StrumLab в настройках телефона.' : 'Камера не включилась: ' + e.message)
  }
  Object.assign(video, { muted: true, playsInline: true, srcObject: stream })
  try { await video.play() } catch (e) { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; throw new Error('Камера не показывает картинку: ' + e.message) }
  const W = 80, H = 60, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d', { willReadFrequently: true })
  const gate = nodGate()
  let prev = null
  const timer = setInterval(() => {
    g.drawImage(video, 0, 0, W, H)
    const cur = g.getImageData(0, 0, W, H).data
    if (prev && gate(motion(prev, cur, W, H), performance.now())) onNod()
    prev = cur
  }, 100)
  return () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); video.srcObject = null }
}
