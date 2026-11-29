import { z } from 'zod'
import type { UsuarioAdmin } from '../api/administracion'
import { campoCorreo, campoNombre, campoPassword } from '../sesion/esquemas'

export const MOTIVO_MAXIMO = 500

// RF-GP-04
export const esquemaMotivo = z.object({
  motivo: z
    .string()
    .trim()
    .min(1, 'Escribe el motivo del rechazo; el solicitante lo verá.')
    .max(MOTIVO_MAXIMO, `El motivo no puede superar ${MOTIVO_MAXIMO} caracteres.`),
})

export type ValoresMotivo = z.input<typeof esquemaMotivo>

// RF-CA-01, RF-CA-14
export const esquemaNuevoUsuario = z.object({
  nombre: campoNombre,
  correo: campoCorreo,
  password: campoPassword,
  rol: z.enum(['Estandar', 'Administrador'], 'Elige el rol.'),
  activarInmediatamente: z.boolean(),
})

export type ValoresNuevoUsuario = z.input<typeof esquemaNuevoUsuario>

export const NUEVO_USUARIO_VACIO: ValoresNuevoUsuario = {
  nombre: '',
  correo: '',
  password: '',
  rol: 'Estandar',
  activarInmediatamente: true,
}

export interface AccionesUsuario {
  rolDestino: UsuarioAdmin['rol']
  puedeCambiarRol: boolean
  puedeCambiarEstado: boolean
  esUnoMismo: boolean
}

// RF-CA-08, RF-CA-20
export function accionesDeUsuario(usuario: UsuarioAdmin, miId: string): AccionesUsuario {
  const esUnoMismo = usuario.id === miId
  return {
    rolDestino: usuario.rol === 'Administrador' ? 'Estandar' : 'Administrador',
    puedeCambiarRol: !esUnoMismo,
    puedeCambiarEstado: !esUnoMismo,
    esUnoMismo,
  }
}

export const etiquetaRol = (rol: string) => (rol === 'Administrador' ? 'Administrador' : 'Estándar')

export const paginasTotales = (total: number, tamanoPagina: number) =>
  Math.max(1, Math.ceil(total / tamanoPagina))
