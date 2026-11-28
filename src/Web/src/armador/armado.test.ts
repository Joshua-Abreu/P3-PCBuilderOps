import { describe, expect, it } from 'vitest'
import type { Componente } from '../api/componentes'
import {
  ARMADO_VACIO,
  CANTIDAD_MAXIMA,
  cambiarCantidad,
  elegirCpu,
  elegirPlaca,
  lineasDelArmado,
  modulosDeMemoria,
  opcionesDeFuente,
  opcionesDeMemoria,
  opcionesDePlaca,
  piezasDelArmado,
  ranurasDisponibles,
} from './armado'

const componente = (
  id: string,
  categoria: string,
  socketOInterfaz: string,
  datos: Partial<Componente> = {},
): Componente => ({
  id,
  nombre: id,
  categoria,
  fabricante: 'Marca',
  socketOInterfaz,
  consumoWatts: 50,
  potenciaWatts: null,
  precio: 100,
  stockDisponible: 5,
  tipoMemoria: null,
  ranurasMemoria: null,
  estaActivo: true,
  imagenUrl: null,
  ...datos,
})

const catalogo: Componente[] = [
  componente('cpu-am5', 'Cpu', 'AM5'),
  componente('cpu-am4', 'Cpu', 'AM4'),
  componente('placa-am4', 'PlacaBase', 'AM4', {
    tipoMemoria: 'DDR4',
    ranurasMemoria: 2,
    precio: 90,
  }),
  componente('placa-am5', 'PlacaBase', 'AM5', {
    tipoMemoria: 'DDR5',
    ranurasMemoria: 4,
    precio: 190,
  }),
  componente('ram-ddr4', 'Ram', 'DDR4', { precio: 40 }),
  componente('ram-ddr5', 'Ram', 'DDR5', { precio: 110 }),
  componente('gpu', 'Gpu', 'PCIe 4.0', { consumoWatts: 200 }),
  componente('fuente-450', 'Fuente', 'ATX', { consumoWatts: 0, potenciaWatts: 450, precio: 50 }),
  componente('fuente-850', 'Fuente', 'ATX', { consumoWatts: 0, potenciaWatts: 850, precio: 140 }),
]

const ids = (opciones: { componente: Componente }[]) => opciones.map((o) => o.componente.id)

// FN-01
describe('lineasDelArmado', () => {
  it('manda una unidad de CPU, placa y fuente y las cantidades de los opcionales', () => {
    const armado = { cpu: 'cpu-am5', placa: 'placa-am5', fuente: null, extras: { gpu: 2, ram: 0 } }
    expect(lineasDelArmado(armado)).toEqual([
      { componenteId: 'cpu-am5', cantidad: 1 },
      { componenteId: 'placa-am5', cantidad: 1 },
      { componenteId: 'gpu', cantidad: 2 },
    ])
  })

  it('un armado vacío no manda líneas', () => {
    expect(lineasDelArmado(ARMADO_VACIO)).toEqual([])
  })
})

// FN-01
describe('opcionesDePlaca', () => {
  it('pone primero las del socket de la CPU y explica por qué las otras no sirven', () => {
    const opciones = opcionesDePlaca(catalogo, 'cpu-am5')
    expect(ids(opciones)).toEqual(['placa-am5', 'placa-am4'])
    expect(opciones[0].motivo).toBeNull()
    expect(opciones[1].motivo).toBe('Usa AM4 y tu CPU usa AM5.')
  })

  it('sin CPU elegida todas están disponibles, de la más barata a la más cara', () => {
    const opciones = opcionesDePlaca(catalogo, null)
    expect(ids(opciones)).toEqual(['placa-am4', 'placa-am5'])
    expect(opciones.every((o) => o.motivo === null)).toBe(true)
  })
})

// FN-01
describe('opcionesDeMemoria', () => {
  it('pone primero la memoria del tipo de la placa y explica la otra', () => {
    const opciones = opcionesDeMemoria(catalogo, 'placa-am5')
    expect(ids(opciones)).toEqual(['ram-ddr5', 'ram-ddr4'])
    expect(opciones[1].motivo).toBe('Es DDR4 y la placa base usa DDR5.')
  })
})

// FN-01
describe('opcionesDeFuente', () => {
  it('marca las fuentes que no cubren el consumo y deja las que alcanzan, incluso justas', () => {
    const opciones = opcionesDeFuente(catalogo, 450)
    expect(opciones.map((o) => o.motivo)).toEqual([null, null])
    expect(opcionesDeFuente(catalogo, 451)[0].motivo).toBe(
      'Entrega 450 W y el armado consume 451 W.',
    )
  })
})

// FN-01
describe('cambios del armado', () => {
  it('cambiar a una CPU de otro socket quita la placa; del mismo socket la conserva', () => {
    const armado = { ...ARMADO_VACIO, cpu: 'cpu-am5', placa: 'placa-am5' }
    expect(elegirCpu(catalogo, armado, 'cpu-am4').placa).toBeNull()
    expect(elegirCpu(catalogo, armado, 'cpu-am5').placa).toBe('placa-am5')
  })

  it('elegir una placa quita la memoria de otro tipo y deja lo demás', () => {
    const armado = { ...ARMADO_VACIO, extras: { 'ram-ddr4': 2, 'ram-ddr5': 1, gpu: 1 } }
    expect(elegirPlaca(catalogo, armado, 'placa-am5').extras).toEqual({ 'ram-ddr5': 1, gpu: 1 })
  })

  it('las cantidades quedan entre 0 y el máximo, y 0 quita el componente', () => {
    let armado = cambiarCantidad(ARMADO_VACIO, 'gpu', CANTIDAD_MAXIMA + 5)
    expect(armado.extras.gpu).toBe(CANTIDAD_MAXIMA)
    armado = cambiarCantidad(armado, 'gpu', 0)
    expect(armado.extras).toEqual({})
    expect(cambiarCantidad(armado, 'gpu', -1).extras).toEqual({})
  })

  it('cuenta los módulos de memoria contra las ranuras de la placa', () => {
    const armado = { ...ARMADO_VACIO, placa: 'placa-am4', extras: { 'ram-ddr4': 2, gpu: 1 } }
    expect(modulosDeMemoria(catalogo, armado)).toBe(2)
    expect(ranurasDisponibles(catalogo, armado)).toBe(2)
    expect(ranurasDisponibles(catalogo, ARMADO_VACIO)).toBe(CANTIDAD_MAXIMA)
  })

  it('el resumen trae cada pieza con su cantidad y omite las que ya no existen', () => {
    const armado = { ...ARMADO_VACIO, cpu: 'cpu-am5', fuente: 'retirada', extras: { gpu: 2 } }
    expect(piezasDelArmado(catalogo, armado).map((p) => [p.componente.id, p.cantidad])).toEqual([
      ['cpu-am5', 1],
      ['gpu', 2],
    ])
  })
})
