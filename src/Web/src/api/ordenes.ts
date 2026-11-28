import { pedir } from './cliente'

export interface LineaCotizacion {
  componenteId: string
  cantidad: number
}

export interface ValidacionArmado {
  esCompatible: boolean
  faltantes: string[]
  problemas: string[]
  advertencias: string[]
  consumoWatts: number
  potenciaWatts: number | null
  total: number
}

export interface DetalleOrden {
  componenteId: string
  componente: string
  cantidad: number
  precioUnitario: number
}

export interface OrdenDetalle {
  id: string
  codigoSeguimiento: string
  estado: string
  costoTotal: number
  fechaCreacionUtc: string
  detalles: DetalleOrden[]
}

// FN-01
export const validarArmado = (componentes: LineaCotizacion[], senal?: AbortSignal) =>
  pedir<ValidacionArmado>('/componentes/validar', {
    metodo: 'POST',
    cuerpo: { componentes },
    senal,
  })

// FN-01, RF-NEG-06
export const cotizarOrden = (componentes: LineaCotizacion[]) =>
  pedir<OrdenDetalle>('/ordenes', { metodo: 'POST', cuerpo: { componentes } })
