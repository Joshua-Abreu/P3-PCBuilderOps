import { describe, expect, it } from 'vitest'
import { formatearTamano } from '../catalogo/formato'
import { claseEstado, etiquetaEstado, lineaDeEstados } from './estados'

const historial = [
  { estadoAnterior: null, estadoNuevo: 'Cotizada', fechaUtc: '2026-11-28T03:00:00Z' },
  { estadoAnterior: 'Cotizada', estadoNuevo: 'EnArmado', fechaUtc: '2026-11-28T04:00:00Z' },
]

// FN-05, RF-NEG-03
describe('lineaDeEstados', () => {
  it('marca los estados alcanzados con su fecha y el actual, y deja los siguientes pendientes', () => {
    const linea = lineaDeEstados(historial, 'EnArmado')
    expect(linea.map((p) => [p.estado, p.alcanzado, p.actual, p.fechaUtc])).toEqual([
      ['Cotizada', true, false, '2026-11-28T03:00:00Z'],
      ['EnArmado', true, true, '2026-11-28T04:00:00Z'],
      ['EnPruebas', false, false, null],
      ['Entregada', false, false, null],
    ])
  })

  it('una orden anterior al historial queda alcanzada aunque falte la fecha de ese paso', () => {
    const linea = lineaDeEstados([historial[0]], 'EnPruebas')
    expect(linea.map((p) => [p.alcanzado, p.fechaUtc])).toEqual([
      [true, '2026-11-28T03:00:00Z'],
      [true, null],
      [true, null],
      [false, null],
    ])
  })
})

describe('estados de la orden', () => {
  it('muestra el nombre en español y un color por estado', () => {
    expect(etiquetaEstado('EnPruebas')).toBe('En pruebas')
    expect(claseEstado('Entregada')).toContain('text-exito')
    expect(etiquetaEstado('Desconocido')).toBe('Desconocido')
  })
})

describe('formatearTamano', () => {
  it('usa bytes, KB o MB según el tamaño', () => {
    expect(formatearTamano(512)).toBe('512 B')
    expect(formatearTamano(1536)).toBe('1.5 KB')
    expect(formatearTamano(10 * 1024 * 1024)).toBe('10.0 MB')
  })
})
