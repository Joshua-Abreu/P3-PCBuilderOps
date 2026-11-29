import type { Usuario } from '../api/auth'
import { cumpleRequisito, type Requisito } from '../sesion/acceso'

export interface Enlace {
  ruta: string
  texto: string
  requisito?: Requisito
  soloVisitantesOClientes?: boolean
  exacta?: boolean
}

export const RUTA_NOTIFICACIONES = '/notificaciones'

const enlaces: Enlace[] = [
  { ruta: '/', texto: 'Inicio', exacta: true },
  { ruta: '/catalogo', texto: 'Catálogo' },
  { ruta: '/admin/catalogo', texto: 'Administrar catálogo', requisito: 'administrador' },
  { ruta: '/armar', texto: 'Armar mi PC', soloVisitantesOClientes: true },
  { ruta: '/mis-ordenes', texto: 'Mis órdenes', requisito: 'cliente' },
  { ruta: '/solicitudes', texto: 'Mis solicitudes', requisito: 'cliente' },
  { ruta: '/documentos', texto: 'Documentos', requisito: 'sesion' },
  { ruta: '/taller', texto: 'Taller', requisito: 'taller' },
  { ruta: '/admin/asignar', texto: 'Asignar técnicos', requisito: 'administrador' },
  { ruta: '/admin/solicitudes', texto: 'Solicitudes', requisito: 'administrador' },
  { ruta: '/admin/usuarios', texto: 'Usuarios', requisito: 'administrador' },
  { ruta: '/admin/auditoria', texto: 'Auditoría', requisito: 'administrador' },
  { ruta: '/admin', texto: 'Administración', requisito: 'administrador', exacta: true },
  { ruta: '/reportes', texto: 'Reportes', requisito: 'sesion' },
  { ruta: RUTA_NOTIFICACIONES, texto: 'Notificaciones', requisito: 'sesion' },
]

export const enlacesVisibles = (usuario: Usuario | null) =>
  enlaces.filter(({ requisito, soloVisitantesOClientes }) => {
    if (soloVisitantesOClientes) return !usuario || cumpleRequisito(usuario, 'cliente')
    return !requisito || cumpleRequisito(usuario, requisito)
  })
