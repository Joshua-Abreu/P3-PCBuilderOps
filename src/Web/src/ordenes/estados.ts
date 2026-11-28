import type { EntradaHistorialOrden } from '../api/ordenes'

export const ESTADOS_ORDEN = [
  {
    valor: 'Cotizada',
    etiqueta: 'Cotizada',
    descripcion: 'El taller recibió tu cotización.',
    clase: 'border-borde-fuerte text-texto-claro',
  },
  {
    valor: 'EnArmado',
    etiqueta: 'En armado',
    descripcion: 'Un técnico está armando tu equipo.',
    clase: 'border-aviso/50 text-aviso',
  },
  {
    valor: 'EnPruebas',
    etiqueta: 'En pruebas',
    descripcion: 'El equipo pasa pruebas de estrés y benchmarking.',
    clase: 'border-acento/50 text-acento-texto',
  },
  {
    valor: 'Entregada',
    etiqueta: 'Entregada',
    descripcion: 'El equipo aprobó sus pruebas y quedó entregado.',
    clase: 'border-exito/50 text-exito',
  },
] as const

const buscar = (estado: string) => ESTADOS_ORDEN.find((e) => e.valor === estado)

export const etiquetaEstado = (estado: string) => buscar(estado)?.etiqueta ?? estado

export const claseEstado = (estado: string) =>
  buscar(estado)?.clase ?? 'border-borde-fuerte text-texto-claro'

export interface PasoDeLaLinea {
  estado: string
  etiqueta: string
  descripcion: string
  fechaUtc: string | null
  alcanzado: boolean
  actual: boolean
}

// FN-05, RF-NEG-03
export function lineaDeEstados(
  historial: readonly EntradaHistorialOrden[],
  estadoActual: string,
): PasoDeLaLinea[] {
  const posicionActual = ESTADOS_ORDEN.findIndex((e) => e.valor === estadoActual)

  return ESTADOS_ORDEN.map((estado, posicion) => ({
    estado: estado.valor,
    etiqueta: estado.etiqueta,
    descripcion: estado.descripcion,
    fechaUtc: historial.find((h) => h.estadoNuevo === estado.valor)?.fechaUtc ?? null,
    alcanzado: posicion <= posicionActual,
    actual: posicion === posicionActual,
  }))
}
