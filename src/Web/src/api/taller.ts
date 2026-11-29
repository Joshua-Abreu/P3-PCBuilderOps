import { pedir } from './cliente'
import type { OrdenDetalle, OrdenResumen } from './ordenes'

export interface Tecnico {
  usuarioId: string
  nombre: string
  correo: string
  fechaOtorgadoUtc: string
}

export interface DatosPrueba {
  tipoSoftwarePrueba: string
  temperaturaMaximaCpu: number
  temperaturaMaximaGpu: number
  puntajeBenchmark: number
  esAprobada: boolean
}

// RF-GP-05
export const listarOrdenesTaller = () => pedir<OrdenResumen[]>('/taller/ordenes')

// FN-03, FN-04, RF-GP-05
export const obtenerOrdenTaller = (id: string) => pedir<OrdenDetalle>(`/taller/ordenes/${id}`)

// FN-02
export const listarTecnicos = () => pedir<Tecnico[]>('/taller/tecnicos')

// FN-02
export const iniciarArmado = (ordenId: string, tecnicoId: string) =>
  pedir<OrdenDetalle>(`/ordenes/${ordenId}/iniciar-armado`, {
    metodo: 'POST',
    cuerpo: { tecnicoId },
  })

// FN-04
export const pasarAPruebas = (ordenId: string) =>
  pedir<OrdenDetalle>(`/taller/ordenes/${ordenId}/pasar-a-pruebas`, { metodo: 'POST' })

// FN-03
export const registrarPrueba = (ordenId: string, datos: DatosPrueba) =>
  pedir<OrdenDetalle>(`/taller/ordenes/${ordenId}/pruebas`, { metodo: 'POST', cuerpo: datos })

// FN-04
export const entregarOrden = (ordenId: string) =>
  pedir<OrdenDetalle>(`/taller/ordenes/${ordenId}/entregar`, { metodo: 'POST' })
