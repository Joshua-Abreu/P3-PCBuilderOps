import { pedir } from './cliente'

export interface Solicitud {
  id: string
  solicitanteId: string
  permiso: string
  estado: string
  aprobadorId: string | null
  fechaCreacionUtc: string
  fechaResolucionUtc: string | null
  motivoRechazo: string | null
}

// RF-GP-02
export const listarMisSolicitudes = () => pedir<Solicitud[]>('/permisos/solicitudes/mias')

// RF-GP-01
export const solicitarPermiso = (permiso: string) =>
  pedir<Solicitud>('/permisos/solicitudes', { metodo: 'POST', cuerpo: { permiso } })
