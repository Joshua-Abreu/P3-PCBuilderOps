import type { Componente } from '../api/componentes'
import type { LineaCotizacion } from '../api/ordenes'

export const CANTIDAD_MAXIMA = 16

export const CATEGORIAS_OPCIONALES = ['Ram', 'Gpu', 'Almacenamiento'] as const

export interface Armado {
  cpu: string | null
  placa: string | null
  fuente: string | null
  extras: Record<string, number>
}

export const ARMADO_VACIO: Armado = { cpu: null, placa: null, fuente: null, extras: {} }

export interface Opcion {
  componente: Componente
  motivo: string | null
}

const porPrecio = (a: Componente, b: Componente) => a.precio - b.precio

export const deCategoria = (componentes: readonly Componente[], categoria: string) =>
  componentes.filter((c) => c.categoria === categoria).sort(porPrecio)

const buscar = (componentes: readonly Componente[], id: string | null) =>
  id === null ? undefined : componentes.find((c) => c.id === id)

const primeroLasCompatibles = (opciones: Opcion[]) =>
  [...opciones].sort((a, b) => Number(a.motivo !== null) - Number(b.motivo !== null))

// FN-01
export function lineasDelArmado(armado: Armado): LineaCotizacion[] {
  const unicas = [armado.cpu, armado.placa, armado.fuente]
    .filter((id): id is string => id !== null)
    .map((componenteId) => ({ componenteId, cantidad: 1 }))

  const extras = Object.entries(armado.extras)
    .filter(([, cantidad]) => cantidad > 0)
    .map(([componenteId, cantidad]) => ({ componenteId, cantidad }))

  return [...unicas, ...extras]
}

// FN-01
export function opcionesDePlaca(
  componentes: readonly Componente[],
  cpuId: string | null,
): Opcion[] {
  const cpu = buscar(componentes, cpuId)

  return primeroLasCompatibles(
    deCategoria(componentes, 'PlacaBase').map((placa) => ({
      componente: placa,
      motivo:
        cpu && placa.socketOInterfaz !== cpu.socketOInterfaz
          ? `Usa ${placa.socketOInterfaz} y tu CPU usa ${cpu.socketOInterfaz}.`
          : null,
    })),
  )
}

// FN-01
export function opcionesDeMemoria(
  componentes: readonly Componente[],
  placaId: string | null,
): Opcion[] {
  const placa = buscar(componentes, placaId)

  return primeroLasCompatibles(
    deCategoria(componentes, 'Ram').map((memoria) => ({
      componente: memoria,
      motivo:
        placa?.tipoMemoria && memoria.socketOInterfaz !== placa.tipoMemoria
          ? `Es ${memoria.socketOInterfaz} y la placa base usa ${placa.tipoMemoria}.`
          : null,
    })),
  )
}

export function modulosDeMemoria(componentes: readonly Componente[], armado: Armado) {
  return deCategoria(componentes, 'Ram').reduce(
    (suma, memoria) => suma + (armado.extras[memoria.id] ?? 0),
    0,
  )
}

export function ranurasDisponibles(componentes: readonly Componente[], armado: Armado) {
  return buscar(componentes, armado.placa)?.ranurasMemoria ?? CANTIDAD_MAXIMA
}

// FN-01
export function opcionesDeFuente(
  componentes: readonly Componente[],
  consumoWatts: number,
): Opcion[] {
  return deCategoria(componentes, 'Fuente').map((fuente) => ({
    componente: fuente,
    motivo:
      fuente.potenciaWatts !== null && fuente.potenciaWatts < consumoWatts
        ? `Entrega ${fuente.potenciaWatts} W y el armado consume ${consumoWatts} W.`
        : null,
  }))
}

// FN-01
export function elegirCpu(
  componentes: readonly Componente[],
  armado: Armado,
  cpuId: string,
): Armado {
  const cpu = buscar(componentes, cpuId)
  const placa = buscar(componentes, armado.placa)
  const placaSigueSirviendo = placa && cpu && placa.socketOInterfaz === cpu.socketOInterfaz

  return { ...armado, cpu: cpuId, placa: placaSigueSirviendo ? armado.placa : null }
}

// FN-01
export function elegirPlaca(
  componentes: readonly Componente[],
  armado: Armado,
  placaId: string,
): Armado {
  const placa = buscar(componentes, placaId)
  const extras = { ...armado.extras }

  for (const memoria of deCategoria(componentes, 'Ram'))
    if (placa?.tipoMemoria && memoria.socketOInterfaz !== placa.tipoMemoria)
      delete extras[memoria.id]

  return { ...armado, placa: placaId, extras }
}

export function cambiarCantidad(armado: Armado, componenteId: string, cantidad: number): Armado {
  const extras = { ...armado.extras }
  const ajustada = Math.min(Math.max(cantidad, 0), CANTIDAD_MAXIMA)

  if (ajustada === 0) delete extras[componenteId]
  else extras[componenteId] = ajustada

  return { ...armado, extras }
}

export interface PiezaDelResumen {
  componente: Componente
  cantidad: number
}

export function piezasDelArmado(
  componentes: readonly Componente[],
  armado: Armado,
): PiezaDelResumen[] {
  return lineasDelArmado(armado).flatMap(({ componenteId, cantidad }) => {
    const componente = buscar(componentes, componenteId)
    return componente ? [{ componente, cantidad }] : []
  })
}
