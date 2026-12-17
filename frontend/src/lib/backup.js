import { api, LOCAL } from './api'

// Резервная копия одним файлом: в APK — в «Документы» телефона, в браузере — обычной загрузкой.
export async function saveBackup() {
  const data = LOCAL ? (await import('./local')).exportData() : await api('my/export/')
  const json = JSON.stringify(data, null, 1)
  const name = `strumlab-${new Date().toLocaleDateString('sv')}.json`
  if (window.Capacitor?.isNativePlatform?.()) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
    await Filesystem.writeFile({ path: name, data: json, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true })
    return `Документы/${name}`
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  return name
}
