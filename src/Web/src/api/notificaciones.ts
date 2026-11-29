import { pedir } from './cliente'

export interface Notificacion {
  id: string
  asunto: string
  mensaje: string
  esLeida: boolean
  fechaCreacionUtc: string
  fechaLecturaUtc: string | null
}

export interface Bandeja {
  noLeidas: number
  notificaciones: Notificacion[]
}

export interface Preferencias {
  correoActivo: boolean
}

// RF-NOT-04
export const listarNotificaciones = (soloNoLeidas = false) =>
  pedir<Bandeja>(`/notificaciones${soloNoLeidas ? '?soloNoLeidas=true' : ''}`)

// RF-NOT-05
export const marcarLeida = (id: string) =>
  pedir<Notificacion>(`/notificaciones/${id}/leida`, { metodo: 'PATCH' })

// RF-NOT-07
export const obtenerPreferencias = () => pedir<Preferencias>('/notificaciones/preferencias')

// RF-NOT-07
export const actualizarPreferencias = (correoActivo: boolean) =>
  pedir<Preferencias>('/notificaciones/preferencias', { metodo: 'PUT', cuerpo: { correoActivo } })
