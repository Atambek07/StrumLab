// data-go из содержания уроков («тип:значение») → путь роутера.
export function goPath(a) {
  const i = a.indexOf(':'), k = a.slice(0, i), v = a.slice(i + 1)
  if (k === 'push') return '/' + v
  if (k === 'tab') return v === 'songs' ? '/' : '/' + v
  if (k === 'strum') return '/strum/' + v
  if (k === 'lesson') return '/lesson/' + v
  if (k === 'lessons') return '/lessons/' + v
  if (k === 'trainer') return '/trainer/' + encodeURIComponent(v)
  return '/'
}
