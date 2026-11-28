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

export interface PruebaOrden {
  id: string
  tipoSoftwarePrueba: string
  temperaturaMaximaCpu: number
  temperaturaMaximaGpu: number
  puntajeBenchmark: number
  esAprobada: boolean
  fechaEjecucionUtc: string
}

export interface EntradaHistorialOrden {
  estadoAnterior: string | null
  estadoNuevo: string
  fechaUtc: string
}

export interface OrdenResumen {
  id: string
  codigoSeguimiento: string
  clienteUsuarioId: string
  clienteNombre: string
  tecnicoAsignadoId: string | null
  tecnicoNombre: string | null
  estado: string
  costoTotal: number
  fechaCreacionUtc: string
}

export interface OrdenDetalle extends OrdenResumen {
  detalles: DetalleOrden[]
  pruebas: PruebaOrden[]
  historial: EntradaHistorialOrden[]
}

export interface CostoConvertido {
  ordenId: string
  codigoSeguimiento: string
  monedaOrigen: string
  costoOriginal: number
  monedaDestino: string
  tasa: number
  costoEnMonedaDestino: number
  tasaActualizadaUtc: string
  fuente: string
}

// FN-05
export const listarMisOrdenes = () => pedir<OrdenResumen[]>('/ordenes/mias')

// FN-05, RF-NEG-06
export const obtenerMiOrden = (id: string) => pedir<OrdenDetalle>(`/ordenes/${id}`)

// FN-01
export const convertirCosto = (id: string, moneda: string) =>
  pedir<CostoConvertido>(`/ordenes/${id}/costo?moneda=${encodeURIComponent(moneda)}`)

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
