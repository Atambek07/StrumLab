import { api, LOCAL } from './api'

const AT = 'strumlab.backupAt'
// Дней с последней копии; null — копии ещё не было.
export const backupAge = (now = Date.now()) => { const t = +localStorage.getItem(AT); return t ? Math.floor((now - t) / 864e5) : null }
// Напоминать, если есть что терять, а копии нет или ей две недели и больше.
export const needsBackup = (hasData, now) => hasData && (backupAge(now) ?? 99) >= 14

// Резервная копия одним файлом: в APK — в «Документы» телефона, в браузере — обычной загрузкой.
export async function saveBackup() {
  const data = LOCAL ? (await import('./local')).exportData() : await api('my/export/')
  const json = JSON.stringify(data, null, 1)
  const name = `strumlab-${new Date().toLocaleDateString('sv')}.json`
  if (window.Capacitor?.isNativePlatform?.()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    await Filesystem.writeFile({ path: name, data: json, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true })
    localStorage.setItem(AT, String(Date.now()))
    return `Документы/${name}`
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  localStorage.setItem(AT, String(Date.now()))
  return name
}
