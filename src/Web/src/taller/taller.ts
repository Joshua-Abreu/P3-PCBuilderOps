import { z } from 'zod'
import type { OrdenResumen } from '../api/ordenes'
import type { DatosPrueba } from '../api/taller'

export const TEMPERATURA_MAXIMA = 150
export const SOFTWARE_MAXIMO = 100

export interface AccionesVisibles {
  asignar: boolean
  pasarAPruebas: boolean
  registrarPrueba: boolean
  entregar: boolean
}

// RD-04
export function accionesVisibles(estado: string, esAdministrador: boolean): AccionesVisibles {
  return {
    asignar: estado === 'Cotizada' && esAdministrador,
    pasarAPruebas: estado === 'EnArmado',
    registrarPrueba: estado === 'EnPruebas',
    entregar: estado === 'EnPruebas',
  }
}

export interface FiltrosTaller {
  estado: string
  soloMias: boolean
}

// RF-GP-05
export function filtrarTaller(
  ordenes: readonly OrdenResumen[],
  { estado, soloMias }: FiltrosTaller,
  usuarioId: string,
): OrdenResumen[] {
  return ordenes.filter(
    (o) => (!estado || o.estado === estado) && (!soloMias || o.tecnicoAsignadoId === usuarioId),
  )
}

export const contarPorEstado = (ordenes: readonly OrdenResumen[]) =>
  ordenes.reduce<Record<string, number>>((cuenta, o) => {
    cuenta[o.estado] = (cuenta[o.estado] ?? 0) + 1
    return cuenta
  }, {})

const leerNumero = (texto: string) => (texto.trim() === '' ? Number.NaN : Number(texto.trim()))

const temperatura = (componente: string) =>
  z
    .string()
    .refine(
      (valor) =>
        /^\d+(\.\d{1,2})?$/.test(valor.trim()) &&
        leerNumero(valor) > 0 &&
        leerNumero(valor) <= TEMPERATURA_MAXIMA,
      `La temperatura de la ${componente} debe ser mayor que 0 y hasta ${TEMPERATURA_MAXIMA} °C, con dos decimales como máximo.`,
    )

// FN-03, RD-07
export const esquemaPrueba = z.object({
  tipoSoftwarePrueba: z
    .string()
    .trim()
    .min(1, 'El software de la prueba es obligatorio.')
    .max(SOFTWARE_MAXIMO, `El software no puede superar ${SOFTWARE_MAXIMO} caracteres.`),
  temperaturaMaximaCpu: temperatura('CPU'),
  temperaturaMaximaGpu: temperatura('GPU'),
  puntajeBenchmark: z
    .string()
    .refine(
      (valor) => /^\d+$/.test(valor.trim()) && leerNumero(valor) <= 2_147_483_647,
      'El puntaje debe ser un número entero sin signo.',
    ),
  veredicto: z.enum(['aprobada', 'reprobada'], 'Indica si la prueba se aprobó.'),
})

export type ValoresPrueba = z.input<typeof esquemaPrueba>

export const PRUEBA_VACIA: ValoresPrueba = {
  tipoSoftwarePrueba: '',
  temperaturaMaximaCpu: '',
  temperaturaMaximaGpu: '',
  puntajeBenchmark: '',
  veredicto: '' as ValoresPrueba['veredicto'],
}

export const aDatosPrueba = (valores: ValoresPrueba): DatosPrueba => ({
  tipoSoftwarePrueba: valores.tipoSoftwarePrueba.trim(),
  temperaturaMaximaCpu: leerNumero(valores.temperaturaMaximaCpu),
  temperaturaMaximaGpu: leerNumero(valores.temperaturaMaximaGpu),
  puntajeBenchmark: leerNumero(valores.puntajeBenchmark),
  esAprobada: valores.veredicto === 'aprobada',
})
