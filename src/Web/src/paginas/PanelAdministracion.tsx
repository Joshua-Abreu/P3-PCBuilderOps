import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { listarSolicitudesPendientes, listarUsuarios } from '../api/administracion'
import { listarOrdenesTaller } from '../api/taller'

interface Seccion {
  ruta: string
  titulo: string
  descripcion: string
  dato?: string
}

function TarjetaSeccion({ ruta, titulo, descripcion, dato }: Seccion) {
  return (
    <Link
      to={ruta}
      className="flex flex-col gap-2 rounded-xl border border-borde bg-superficie p-5 transition-colors hover:border-acento/60"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {dato && <span className="font-mono text-sm font-semibold text-acento-texto">{dato}</span>}
      </div>
      <p className="text-sm text-texto-suave">{descripcion}</p>
    </Link>
  )
}

const contar = (cantidad: number | undefined, singular: string, plural: string) =>
  cantidad === undefined ? undefined : `${cantidad} ${cantidad === 1 ? singular : plural}`

// RD-06
export function PanelAdministracion() {
  const pendientes = useQuery({
    queryKey: ['permisos', 'pendientes'],
    queryFn: listarSolicitudesPendientes,
  })
  const ordenes = useQuery({ queryKey: ['taller', 'ordenes'], queryFn: listarOrdenesTaller })
  const usuarios = useQuery({
    queryKey: ['usuarios', 'lista', { pagina: 1, tamanoPagina: 10, rol: '', activo: '' }],
    queryFn: () => listarUsuarios({ pagina: 1, tamanoPagina: 10, rol: '', activo: '' }),
  })

  const cotizadas = ordenes.data?.filter((o) => o.estado === 'Cotizada').length

  const secciones: Seccion[] = [
    {
      ruta: '/admin/solicitudes',
      titulo: 'Solicitudes de permiso',
      descripcion: 'Aprobar o rechazar, con su motivo, las solicitudes para operar el taller.',
      dato: contar(pendientes.data?.length, 'pendiente', 'pendientes'),
    },
    {
      ruta: '/admin/asignar',
      titulo: 'Asignar técnicos',
      descripcion: 'Elegir el técnico de cada orden cotizada e iniciar su armado.',
      dato: contar(cotizadas, 'por asignar', 'por asignar'),
    },
    {
      ruta: '/taller',
      titulo: 'Taller',
      descripcion: 'Todas las órdenes y su avance: armado, pruebas y entrega.',
      dato: contar(ordenes.data?.length, 'orden', 'órdenes'),
    },
    {
      ruta: '/admin/usuarios',
      titulo: 'Usuarios',
      descripcion: 'Crear cuentas, cambiar el rol, activar o desactivar y restablecer contraseñas.',
      dato: contar(usuarios.data?.total, 'usuario', 'usuarios'),
    },
    {
      ruta: '/admin/catalogo',
      titulo: 'Catálogo',
      descripcion: 'Crear y editar componentes, retirarlos y subir sus fotos.',
    },
    {
      ruta: '/documentos',
      titulo: 'Documentos',
      descripcion: 'Los documentos que subieron todos los usuarios.',
    },
    {
      ruta: '/reportes',
      titulo: 'Reportes',
      descripcion: 'Solicitudes por estado y mes, fabricantes y tiempo de ensamble por técnico.',
    },
    {
      ruta: '/admin/auditoria',
      titulo: 'Auditoría',
      descripcion: 'Quién cambió qué y cuándo, con filtros por usuario, entidad y fechas.',
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Administración</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Lo que puedes gestionar como Administrador, con lo que espera tu atención.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {secciones.map((seccion) => (
          <TarjetaSeccion key={seccion.ruta} {...seccion} />
        ))}
      </div>
    </div>
  )
}
