import { z } from 'zod'
import type { FilaSolicitudes, Rango } from '../api/reportes'

export const ESTADOS_SOLICITUD = ['Pendiente', 'Aprobada', 'Aplicada', 'Rechazada'] as const

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/

export function esFechaValida(valor: string) {
  if (!FORMATO_FECHA.test(valor)) return false
  const fecha = new Date(`${valor}T00:00:00Z`)
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(valor)
}

const campoFecha = (nombre: string) =>
  z
    .string()
    .min(1, { message: `Indica la fecha ${nombre}.`, abort: true })
    .refine(esFechaValida, `La fecha ${nombre} no es válida.`)

// RF-REP-05
export const esquemaRango = z
  .object({ desde: campoFecha('desde'), hasta: campoFecha('hasta') })
  .refine(({ desde, hasta }) => desde <= hasta, {
    path: ['hasta'],
    message: 'La fecha hasta no puede ser anterior a desde.',
  })

export type ValoresRango = z.input<typeof esquemaRango>

// RD-11
export const fechaUtc = (fecha: Date) => fecha.toISOString().slice(0, 10)

const diasAntes = (fecha: Date, dias: number) => new Date(fecha.getTime() - dias * 86_400_000)

export type Atajo = 'mes' | '30dias' | 'anio'

export const ATAJOS: { valor: Atajo; texto: string }[] = [
  { valor: 'mes', texto: 'Este mes' },
  { valor: '30dias', texto: 'Últimos 30 días' },
  { valor: 'anio', texto: 'Este año' },
]

export function rangoDeAtajo(atajo: Atajo, hoy: Date): Rango {
  const hasta = fechaUtc(hoy)
  const anio = hoy.getUTCFullYear()
  const mes = String(hoy.getUTCMonth() + 1).padStart(2, '0')

  switch (atajo) {
    case 'mes':
      return { desde: `${anio}-${mes}-01`, hasta }
    case '30dias':
      return { desde: fechaUtc(diasAntes(hoy, 29)), hasta }
    case 'anio':
      return { desde: `${anio}-01-01`, hasta }
  }
}

export function rangoDeLaUrl(parametros: URLSearchParams, hoy: Date): Rango {
  const leido = esquemaRango.safeParse({
    desde: parametros.get('desde') ?? '',
    hasta: parametros.get('hasta') ?? '',
  })
  return leido.success ? leido.data : rangoDeAtajo('30dias', hoy)
}

const nombreMes = new Intl.DateTimeFormat('es-DO', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function etiquetaPeriodo(periodo: string) {
  const texto = nombreMes.format(new Date(`${periodo}-01T00:00:00Z`))
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

const fechaCorta = new Intl.DateTimeFormat('es-DO', { dateStyle: 'medium', timeZone: 'UTC' })

export const etiquetaFecha = (fecha: string) => fechaCorta.format(new Date(`${fecha}T00:00:00Z`))

export interface FilaMes {
  periodo: string
  cantidades: Record<string, number>
  total: number
}

export interface TablaSolicitudes {
  estados: string[]
  meses: FilaMes[]
  totales: Record<string, number>
}

// RF-REP-01
export function tablaSolicitudes(filas: FilaSolicitudes[]): TablaSolicitudes {
  const conocidos: string[] = [...ESTADOS_SOLICITUD]
  const otros = [...new Set(filas.map((f) => f.estado))].filter((e) => !conocidos.includes(e))
  const estados = [...conocidos, ...otros]
  const meses = new Map<string, FilaMes>()
  const totales = Object.fromEntries(estados.map((e) => [e, 0]))

  for (const { periodo, estado, cantidad } of filas) {
    const mes = meses.get(periodo) ?? {
      periodo,
      cantidades: Object.fromEntries(estados.map((e) => [e, 0])),
      total: 0,
    }
    mes.cantidades[estado] += cantidad
    mes.total += cantidad
    totales[estado] += cantidad
    meses.set(periodo, mes)
  }

  return {
    estados,
    meses: [...meses.values()].sort((a, b) => a.periodo.localeCompare(b.periodo)),
    totales,
  }
}

export function formatearMinutos(minutos: number) {
  const redondeados = Math.round(minutos)
  if (minutos < 1) return 'menos de 1 min'
  if (redondeados < 60) return `${redondeados} min`
  const horas = Math.floor(redondeados / 60)
  const resto = redondeados % 60
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`
}

export const proporcion = (valor: number, maximo: number) =>
  maximo <= 0 ? 0 : Math.min(100, Math.max(0, (valor / maximo) * 100))
