import { describe, expect, it } from 'vitest'
import type { OrdenResumen } from '../api/ordenes'
import {
  aDatosPrueba,
  accionesVisibles,
  contarPorEstado,
  esquemaPrueba,
  filtrarTaller,
  type ValoresPrueba,
} from './taller'

const orden = (id: string, estado: string, tecnicoAsignadoId: string | null): OrdenResumen => ({
  id,
  codigoSeguimiento: `ORD-${id}`,
  clienteUsuarioId: 'cliente',
  clienteNombre: 'Ana Gómez',
  tecnicoAsignadoId,
  tecnicoNombre: tecnicoAsignadoId ? 'Juan Pérez' : null,
  estado,
  costoTotal: 100,
  fechaCreacionUtc: '2026-11-28T10:00:00Z',
})

const ordenes = [
  orden('1', 'Cotizada', null),
  orden('2', 'EnArmado', 'juan'),
  orden('3', 'EnPruebas', 'luis'),
  orden('4', 'EnPruebas', 'juan'),
  orden('5', 'Entregada', 'juan'),
]

const prueba: ValoresPrueba = {
  tipoSoftwarePrueba: ' Cinebench R23 ',
  temperaturaMaximaCpu: '78.5',
  temperaturaMaximaGpu: '66',
  puntajeBenchmark: '18900',
  veredicto: 'aprobada',
}

const errores = (valores: ValoresPrueba) => {
  const resultado = esquemaPrueba.safeParse(valores)
  return resultado.success
    ? {}
    : Object.fromEntries(resultado.error.issues.map((i) => [i.path[0], i.message]))
}

// RD-04, FN-02 a FN-04
describe('accionesVisibles', () => {
  it('muestra a cada estado solo sus botones', () => {
    expect(accionesVisibles('Cotizada', true)).toEqual({
      asignar: true,
      pasarAPruebas: false,
      registrarPrueba: false,
      entregar: false,
    })
    expect(accionesVisibles('Cotizada', false).asignar).toBe(false)
    expect(accionesVisibles('EnArmado', false).pasarAPruebas).toBe(true)
    expect(accionesVisibles('EnPruebas', false)).toMatchObject({
      registrarPrueba: true,
      entregar: true,
    })
    expect(Object.values(accionesVisibles('Entregada', true)).some(Boolean)).toBe(false)
  })
})

// RF-GP-05
describe('filtrarTaller', () => {
  it('filtra por estado y por las órdenes asignadas al técnico', () => {
    const ids = (lista: OrdenResumen[]) => lista.map((o) => o.id)
    expect(ids(filtrarTaller(ordenes, { estado: '', soloMias: false }, 'juan'))).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ])
    expect(ids(filtrarTaller(ordenes, { estado: 'EnPruebas', soloMias: false }, 'juan'))).toEqual([
      '3',
      '4',
    ])
    expect(ids(filtrarTaller(ordenes, { estado: '', soloMias: true }, 'juan'))).toEqual([
      '2',
      '4',
      '5',
    ])
    expect(ids(filtrarTaller(ordenes, { estado: 'EnPruebas', soloMias: true }, 'juan'))).toEqual([
      '4',
    ])
  })

  it('cuenta las órdenes de cada estado', () => {
    expect(contarPorEstado(ordenes)).toEqual({
      Cotizada: 1,
      EnArmado: 1,
      EnPruebas: 2,
      Entregada: 1,
    })
  })
})

// FN-03, RD-07
describe('esquemaPrueba', () => {
  it('acepta una prueba completa y la convierte a los datos de la API', () => {
    expect(errores(prueba)).toEqual({})
    expect(aDatosPrueba(prueba)).toEqual({
      tipoSoftwarePrueba: 'Cinebench R23',
      temperaturaMaximaCpu: 78.5,
      temperaturaMaximaGpu: 66,
      puntajeBenchmark: 18900,
      esAprobada: true,
    })
    expect(aDatosPrueba({ ...prueba, veredicto: 'reprobada' }).esAprobada).toBe(false)
  })

  it('acepta los extremos válidos: 150 °C, 0.01 °C y puntaje 0', () => {
    expect(
      errores({
        ...prueba,
        temperaturaMaximaCpu: '150',
        temperaturaMaximaGpu: '0.01',
        puntajeBenchmark: '0',
      }),
    ).toEqual({})
  })

  it('rechaza temperaturas fuera de rango o con más de dos decimales, puntajes con signo o decimales y la falta de veredicto', () => {
    const resultado = errores({
      tipoSoftwarePrueba: '  ',
      temperaturaMaximaCpu: '150.01',
      temperaturaMaximaGpu: '0',
      puntajeBenchmark: '-5',
      veredicto: '' as ValoresPrueba['veredicto'],
    })
    expect(Object.keys(resultado).sort()).toEqual([
      'puntajeBenchmark',
      'temperaturaMaximaCpu',
      'temperaturaMaximaGpu',
      'tipoSoftwarePrueba',
      'veredicto',
    ])
    expect(errores({ ...prueba, temperaturaMaximaCpu: '70.123' })).toHaveProperty(
      'temperaturaMaximaCpu',
    )
    expect(errores({ ...prueba, puntajeBenchmark: '1.5' })).toHaveProperty('puntajeBenchmark')
  })
})
