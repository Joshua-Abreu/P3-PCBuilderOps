import { z } from 'zod'
import type { ValorAuditado } from '../api/auditoria'
import { formatearTamano } from '../catalogo/formato'
import { etiquetaEstado } from '../ordenes/estados'
import { esFechaValida } from '../reportes/reportes'

export const ENTIDADES = [
  { valor: 'SolicitudPermiso', texto: 'Solicitudes de permiso' },
  { valor: 'Documento', texto: 'Documentos' },
  { valor: 'Usuario', texto: 'Usuarios' },
  { valor: 'OrdenEnsamble', texto: 'Órdenes de ensamble' },
] as const

const ACCIONES: Record<string, string> = {
  SolicitudAprobada: 'Aprobó una solicitud de permiso',
  SolicitudRechazada: 'Rechazó una solicitud de permiso',
  DocumentoSubido: 'Subió un documento',
  DocumentoEliminado: 'Eliminó un documento',
  RolCambiado: 'Cambió el rol de un usuario',
  UsuarioDesactivado: 'Desactivó un usuario',
  UsuarioReactivado: 'Reactivó un usuario',
  RestablecimientoForzado: 'Forzó el restablecimiento de una contraseña',
  ContrasenaRestablecida: 'Restableció su contraseña',
  ContrasenaCambiada: 'Cambió su contraseña',
  ArmadoIniciado: 'Inició el armado de una orden',
  OrdenEnPruebas: 'Pasó una orden a pruebas',
  OrdenEntregada: 'Entregó una orden',
}

const CAMPOS: Record<string, string> = {
  estado: 'Estado',
  rol: 'Rol',
  estaActivo: 'Cuenta activa',
  debeCambiarPassword: 'Debe cambiar la contraseña',
  iniciadoPor: 'Iniciado por',
  permiso: 'Permiso',
  solicitanteId: 'Solicitante',
  motivo: 'Motivo',
  nombre: 'Nombre',
  tipoContenido: 'Tipo de archivo',
  tamanoBytes: 'Tamaño',
  tecnicoAsignadoId: 'Técnico asignado',
}

const VALORES: Record<string, string> = {
  Estandar: 'Estándar',
  NoExistia: 'No existía',
  OperarTaller: 'Operar el taller',
}

export const etiquetaAccion = (accion: string) => ACCIONES[accion] ?? accion

export const etiquetaEntidad = (entidad: string) =>
  ENTIDADES.find((e) => e.valor === entidad)?.texto ?? entidad

export type Nombres = ReadonlyMap<string, string>

export interface Cambio {
  campo: string
  etiqueta: string
  antes: string | null
  despues: string | null
}

const comoObjeto = (valor: ValorAuditado): Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : valor === undefined || valor === null
      ? {}
      : { valor }

export function describirValor(campo: string, valor: unknown, nombres: Nombres): string | null {
  if (valor === undefined) return null
  if (valor === null) return '—'
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No'
  if (campo === 'tamanoBytes' && typeof valor === 'number') return formatearTamano(valor)
  if (typeof valor === 'string') {
    if (campo.endsWith('Id')) return nombres.get(valor) ?? valor
    if (campo === 'estado') return VALORES[valor] ?? etiquetaEstado(valor)
    return VALORES[valor] ?? valor
  }
  if (typeof valor === 'number') return String(valor)
  return JSON.stringify(valor)
}

// RF-AUD-01
export function cambiosDeRegistro(
  anterior: ValorAuditado,
  nuevo: ValorAuditado,
  nombres: Nombres = new Map(),
): Cambio[] {
  const antes = comoObjeto(anterior)
  const despues = comoObjeto(nuevo)
  const campos = [...new Set([...Object.keys(antes), ...Object.keys(despues)])]

  return campos.map((campo) => ({
    campo,
    etiqueta: CAMPOS[campo] ?? campo,
    antes: describirValor(campo, antes[campo], nombres),
    despues: describirValor(campo, despues[campo], nombres),
  }))
}

// RF-AUD-07
export const esquemaFiltrosAuditoria = z
  .object({
    usuarioId: z.string(),
    entidad: z.string(),
    desde: z.string().refine((v) => !v || esFechaValida(v), 'La fecha desde no es válida.'),
    hasta: z.string().refine((v) => !v || esFechaValida(v), 'La fecha hasta no es válida.'),
  })
  .superRefine(({ desde, hasta }, contexto) => {
    if (desde && !hasta)
      contexto.addIssue({ code: 'custom', path: ['hasta'], message: 'Indica también hasta.' })
    else if (hasta && !desde)
      contexto.addIssue({ code: 'custom', path: ['desde'], message: 'Indica también desde.' })
    else if (desde && hasta && desde > hasta)
      contexto.addIssue({
        code: 'custom',
        path: ['hasta'],
        message: 'La fecha hasta no puede ser anterior a desde.',
      })
  })

export type ValoresFiltrosAuditoria = z.input<typeof esquemaFiltrosAuditoria>

export const FILTROS_VACIOS: ValoresFiltrosAuditoria = {
  usuarioId: '',
  entidad: '',
  desde: '',
  hasta: '',
}
