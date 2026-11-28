const dolares = new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'USD' })

export const formatearPrecio = (valor: number) => dolares.format(valor)

const fechaYHora = new Intl.DateTimeFormat('es-DO', { dateStyle: 'medium', timeStyle: 'short' })

// RD-11
export const formatearFecha = (fechaUtc: string) => fechaYHora.format(new Date(fechaUtc))

export function formatearTamano(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
