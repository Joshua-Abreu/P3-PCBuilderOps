import { pedir } from './cliente'
import type { Solicitud } from './permisos'

export interface UsuarioAdmin {
  id: string
  nombre: string
  correo: string
  rol: 'Estandar' | 'Administrador'
  estaActivo: boolean
  fechaCreacionUtc: string
  debeCambiarPassword: boolean
}

export interface PaginaUsuarios {
  total: number
  pagina: number
  tamanoPagina: number
  usuarios: UsuarioAdmin[]
}

export interface FiltrosUsuarios {
  pagina: number
  tamanoPagina: number
  rol: '' | 'Estandar' | 'Administrador'
  activo: '' | 'true' | 'false'
}

export interface NuevoUsuario {
  nombre: string
  correo: string
  password: string
  rol: 'Estandar' | 'Administrador'
  activarInmediatamente: boolean
}

interface Respuesta {
  mensaje: string
}

// RF-GP-02
export const listarSolicitudesPendientes = () =>
  pedir<Solicitud[]>('/permisos/solicitudes/pendientes')

// RF-GP-03, RF-GP-05
export const aprobarSolicitud = (id: string) =>
  pedir<Solicitud>(`/permisos/solicitudes/${id}/aprobar`, { metodo: 'POST' })

// RF-GP-04
export const rechazarSolicitud = (id: string, motivo: string) =>
  pedir<Solicitud>(`/permisos/solicitudes/${id}/rechazar`, { metodo: 'POST', cuerpo: { motivo } })

// RF-CA-08
export function listarUsuarios({ pagina, tamanoPagina, rol, activo }: FiltrosUsuarios) {
  const parametros = new URLSearchParams({
    pagina: String(pagina),
    tamanoPagina: String(tamanoPagina),
  })
  if (rol) parametros.set('rol', rol)
  if (activo) parametros.set('activo', activo)
  return pedir<PaginaUsuarios>(`/usuarios?${parametros}`)
}

export const obtenerUsuario = (id: string) => pedir<UsuarioAdmin>(`/usuarios/${id}`)

// RF-CA-01
export const crearUsuario = (datos: NuevoUsuario) =>
  pedir<UsuarioAdmin>('/usuarios', { metodo: 'POST', cuerpo: datos })

// RF-CA-08
export const cambiarRol = (id: string, rol: UsuarioAdmin['rol']) =>
  pedir<Respuesta>(`/usuarios/${id}/rol`, { metodo: 'PUT', cuerpo: { rol } })

// RF-CA-20
export const cambiarEstadoUsuario = (id: string, activar: boolean) =>
  pedir<Respuesta>(`/usuarios/${id}/estado`, { metodo: 'PATCH', cuerpo: { activar } })

// RF-CA-13
export const forzarRestablecimiento = (id: string) =>
  pedir<Respuesta>(`/usuarios/${id}/forzar-restablecimiento`, { metodo: 'POST' })
