import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { mensajeDeError } from '../api/errores'
import { listarMisSolicitudes, solicitarPermiso, type Solicitud } from '../api/permisos'
import { formatearFecha } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloEnlace } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { esTecnico, PERMISO_TALLER } from '../sesion/acceso'
import { CLAVE_USUARIO, useSesion } from '../sesion/contexto'

const CLAVE = ['solicitudes', 'mias']

const ESTADOS: Record<string, { etiqueta: string; clase: string }> = {
  Pendiente: { etiqueta: 'Pendiente', clase: 'border-aviso/50 text-aviso' },
  Aprobada: { etiqueta: 'Aprobada', clase: 'border-exito/50 text-exito' },
  Aplicada: { etiqueta: 'Aprobada y aplicada', clase: 'border-exito/50 text-exito' },
  Rechazada: { etiqueta: 'Rechazada', clase: 'border-error/50 text-error' },
}

const NOMBRE_PERMISO: Record<string, string> = { [PERMISO_TALLER]: 'Operar el taller' }

function FilaSolicitud({ solicitud }: { solicitud: Solicitud }) {
  const estado = ESTADOS[solicitud.estado] ?? {
    etiqueta: solicitud.estado,
    clase: 'border-borde-fuerte text-texto-claro',
  }

  return (
    <li className="space-y-2 rounded-xl border border-borde bg-superficie p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">
          {NOMBRE_PERMISO[solicitud.permiso] ?? solicitud.permiso}{' '}
          <span className="font-mono text-sm font-normal text-texto-suave">
            ({solicitud.permiso})
          </span>
        </p>
        <span
          className={`rounded-full border bg-superficie-2 px-2.5 py-0.5 text-xs font-semibold ${estado.clase}`}
        >
          {estado.etiqueta}
        </span>
      </div>
      <p className="text-sm text-texto-suave">
        Pedida el {formatearFecha(solicitud.fechaCreacionUtc)}
        {solicitud.fechaResolucionUtc &&
          ` · resuelta el ${formatearFecha(solicitud.fechaResolucionUtc)}`}
      </p>
      {solicitud.motivoRechazo && (
        <p className="text-sm text-texto-claro">
          <span className="text-texto-suave">Motivo: </span>
          {solicitud.motivoRechazo}
        </p>
      )}
    </li>
  )
}

// RF-GP-01, RF-GP-02, RF-GP-05
export function Solicitudes() {
  const { usuario } = useSesion()
  const clienteConsultas = useQueryClient()
  const consulta = useQuery({ queryKey: CLAVE, queryFn: listarMisSolicitudes })
  const solicitud = useMutation({
    mutationFn: () => solicitarPermiso(PERMISO_TALLER),
    onSuccess: () => void clienteConsultas.invalidateQueries({ queryKey: CLAVE }),
  })

  useEffect(() => {
    void clienteConsultas.invalidateQueries({ queryKey: CLAVE_USUARIO })
  }, [clienteConsultas])

  if (consulta.isPending) return <Cargando texto="Cargando tus solicitudes…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Mis solicitudes</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  const tienePermiso = usuario !== null && esTecnico(usuario)
  const hayPendiente = consulta.data.some((s) => s.estado === 'Pendiente')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Mis solicitudes</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Los permisos se piden aquí y los aprueba un Administrador.
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
        <h2 className="text-lg font-semibold">Operar el taller</h2>
        <p className="text-sm text-texto-claro">
          Con este permiso trabajas como técnico: ves las órdenes del taller, las pasas a pruebas,
          registras las pruebas de rendimiento y las entregas.
        </p>
        {tienePermiso ? (
          <Mensaje tipo="exito">
            Ya tienes este permiso.{' '}
            <Link to="/taller" className={estiloEnlace}>
              Ir al taller
            </Link>
          </Mensaje>
        ) : hayPendiente ? (
          <Mensaje>Tu solicitud está pendiente. Te avisaremos cuando la resuelvan.</Mensaje>
        ) : (
          <Boton cargando={solicitud.isPending} onClick={() => solicitud.mutate()}>
            Solicitar el permiso
          </Boton>
        )}
        {solicitud.isError && <Mensaje tipo="error">{mensajeDeError(solicitud.error)}</Mensaje>}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Historial</h2>
        {consulta.data.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no has pedido ningún permiso.</p>
        ) : (
          <ul className="space-y-3">
            {consulta.data.map((s) => (
              <FilaSolicitud key={s.id} solicitud={s} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
