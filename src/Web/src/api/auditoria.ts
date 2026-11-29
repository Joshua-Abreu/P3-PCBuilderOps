import { pedir } from './cliente'

export type ValorAuditado = unknown

export interface RegistroAuditoria {
  id: string
  usuarioId: string
  usuarioNombre: string
  accion: string
  entidad: string
  entidadId: string
  fechaUtc: string
  valorAnterior: ValorAuditado
  valorNuevo: ValorAuditado
}

export interface PaginaAuditoria {
  total: number
  pagina: number
  tamanoPagina: number
  registros: RegistroAuditoria[]
}

export interface FiltrosAuditoria {
  usuarioId: string
  entidad: string
  desde: string
  hasta: string
  pagina: number
  tamanoPagina: number
}

// RF-AUD-06, RF-AUD-07
export function consultarAuditoria(filtros: FiltrosAuditoria) {
  const parametros = new URLSearchParams({
    pagina: String(filtros.pagina),
    tamanoPagina: String(filtros.tamanoPagina),
  })
  if (filtros.usuarioId) parametros.set('usuarioId', filtros.usuarioId)
  if (filtros.entidad) parametros.set('entidad', filtros.entidad)
  if (filtros.desde && filtros.hasta) {
    parametros.set('desde', filtros.desde)
    parametros.set('hasta', filtros.hasta)
  }
  return pedir<PaginaAuditoria>(`/auditoria?${parametros}`)
}
