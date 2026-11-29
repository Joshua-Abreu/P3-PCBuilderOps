import { describe, expect, it } from 'vitest'
import {
  esFechaValida,
  esquemaRango,
  etiquetaPeriodo,
  formatearMinutos,
  proporcion,
  rangoDeAtajo,
  rangoDeLaUrl,
  tablaSolicitudes,
} from './reportes'

const hoy = new Date('2026-11-29T03:30:00Z')

describe('esquemaRango', () => {
  it('acepta un rango válido y uno de un solo día', () => {
    expect(esquemaRango.safeParse({ desde: '2026-11-01', hasta: '2026-11-29' }).success).toBe(true)
    expect(esquemaRango.safeParse({ desde: '2026-11-29', hasta: '2026-11-29' }).success).toBe(true)
  })

  it('pide las dos fechas', () => {
    const resultado = esquemaRango.safeParse({ desde: '', hasta: '' })
    expect(resultado.success).toBe(false)
    expect(resultado.error?.issues.map((i) => i.message)).toEqual([
      'Indica la fecha desde.',
      'Indica la fecha hasta.',
    ])
  })

  it('rechaza un desde posterior a hasta, señalando hasta', () => {
    const resultado = esquemaRango.safeParse({ desde: '2026-11-30', hasta: '2026-11-29' })
    expect(resultado.error?.issues[0]).toMatchObject({
      path: ['hasta'],
      message: 'La fecha hasta no puede ser anterior a desde.',
    })
  })
})

describe('rangoDeAtajo', () => {
  it('calcula los atajos en UTC', () => {
    expect(rangoDeAtajo('mes', hoy)).toEqual({ desde: '2026-11-01', hasta: '2026-11-29' })
    expect(rangoDeAtajo('30dias', hoy)).toEqual({ desde: '2026-10-31', hasta: '2026-11-29' })
    expect(rangoDeAtajo('anio', hoy)).toEqual({ desde: '2026-01-01', hasta: '2026-11-29' })
  })
})

describe('rangoDeLaUrl', () => {
  it('usa el rango de la dirección si trae las dos fechas', () => {
    const parametros = new URLSearchParams('desde=2026-01-01&hasta=2026-02-01')
    expect(rangoDeLaUrl(parametros, hoy)).toEqual({ desde: '2026-01-01', hasta: '2026-02-01' })
  })

  it('usa los últimos 30 días si falta alguna', () => {
    expect(rangoDeLaUrl(new URLSearchParams('desde=2026-01-01'), hoy)).toEqual(
      rangoDeAtajo('30dias', hoy),
    )
  })

  it('usa los últimos 30 días si la dirección trae una fecha imposible o un rango al revés', () => {
    for (const consulta of [
      'desde=2026-13-45&hasta=2026-11-29',
      'desde=2026-02-30&hasta=2026-03-01',
      'desde=2026-11-29&hasta=2026-01-01',
    ])
      expect(rangoDeLaUrl(new URLSearchParams(consulta), hoy)).toEqual(rangoDeAtajo('30dias', hoy))
  })
})

describe('esFechaValida', () => {
  it('acepta fechas del calendario, incluidos los extremos', () => {
    expect(esFechaValida('2024-02-29')).toBe(true)
    expect(esFechaValida('0001-01-01')).toBe(true)
    expect(esFechaValida('9999-12-31')).toBe(true)
  })

  it('rechaza fechas que no existen o mal escritas', () => {
    for (const valor of ['2026-02-29', '2026-13-01', '2026-11-31', '2026-1-01', 'abc', ''])
      expect(esFechaValida(valor)).toBe(false)
  })
})

describe('tablaSolicitudes', () => {
  it('agrupa por mes con una columna por estado y suma los totales', () => {
    const tabla = tablaSolicitudes([
      { periodo: '2026-11', estado: 'Rechazada', cantidad: 1 },
      { periodo: '2026-10', estado: 'Aplicada', cantidad: 2 },
      { periodo: '2026-11', estado: 'Pendiente', cantidad: 3 },
    ])

    expect(tabla.estados).toEqual(['Pendiente', 'Aprobada', 'Aplicada', 'Rechazada'])
    expect(tabla.meses.map((m) => m.periodo)).toEqual(['2026-10', '2026-11'])
    expect(tabla.meses[1]).toEqual({
      periodo: '2026-11',
      cantidades: { Pendiente: 3, Aprobada: 0, Aplicada: 0, Rechazada: 1 },
      total: 4,
    })
    expect(tabla.totales).toEqual({ Pendiente: 3, Aprobada: 0, Aplicada: 2, Rechazada: 1 })
  })

  it('conserva un estado que no conoce en vez de perderlo', () => {
    const tabla = tablaSolicitudes([{ periodo: '2026-11', estado: 'Nuevo', cantidad: 1 }])
    expect(tabla.estados.at(-1)).toBe('Nuevo')
    expect(tabla.totales.Nuevo).toBe(1)
  })

  it('devuelve una tabla vacía sin filas', () => {
    expect(tablaSolicitudes([]).meses).toEqual([])
  })
})

describe('formato', () => {
  it('escribe los minutos en horas y minutos', () => {
    expect(formatearMinutos(0)).toBe('menos de 1 min')
    expect(formatearMinutos(0.6)).toBe('menos de 1 min')
    expect(formatearMinutos(1.4)).toBe('1 min')
    expect(formatearMinutos(45.6)).toBe('46 min')
    expect(formatearMinutos(120)).toBe('2 h')
    expect(formatearMinutos(1565)).toBe('26 h 5 min')
  })

  it('nombra el mes del periodo sin correrse por la zona horaria', () => {
    expect(etiquetaPeriodo('2026-01')).toBe('Enero de 2026')
  })

  it('calcula la proporción de una barra dentro de 0 y 100', () => {
    expect(proporcion(5, 10)).toBe(50)
    expect(proporcion(5, 0)).toBe(0)
    expect(proporcion(12, 10)).toBe(100)
  })
})
