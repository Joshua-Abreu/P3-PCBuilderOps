import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { mensajeDeError } from '../api/errores'
import {
  actualizarPreferencias,
  marcarLeida,
  obtenerPreferencias,
  type Notificacion,
} from '../api/notificaciones'
import { formatearFecha } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { CLAVE_NOTIFICACIONES, textoNoLeidas, useBandeja } from '../notificaciones/bandeja'

const CLAVE_PREFERENCIAS = [...CLAVE_NOTIFICACIONES, 'preferencias']

const estiloFiltro = (activo: boolean) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    activo
      ? 'bg-acento/12 text-acento-texto'
      : 'text-texto-claro hover:bg-superficie-2 hover:text-texto'
  }`

function PreferenciaCorreo() {
  const clienteConsultas = useQueryClient()
  const consulta = useQuery({ queryKey: CLAVE_PREFERENCIAS, queryFn: obtenerPreferencias })
  const cambio = useMutation({
    mutationFn: actualizarPreferencias,
    onSuccess: (preferencias) => clienteConsultas.setQueryData(CLAVE_PREFERENCIAS, preferencias),
  })

  return (
    <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
      <h2 className="text-lg font-semibold">Avisos por correo</h2>
      {consulta.isPending ? (
        <Cargando texto="Cargando tu preferencia…" />
      ) : consulta.isError ? (
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
      ) : (
        <label className="flex items-start gap-3 text-[15px]">
          <input
            type="checkbox"
            checked={consulta.data.correoActivo}
            disabled={cambio.isPending}
            onChange={(evento) => cambio.mutate(evento.target.checked)}
            className="mt-1 size-4 accent-acento"
          />
          <span>
            Recibir también cada aviso en mi correo.
            <span className="block text-sm text-texto-suave">
              Los avisos siempre quedan en esta bandeja. Los correos de tu cuenta (activación y
              recuperación de la contraseña) llegan igual.
            </span>
          </span>
        </label>
      )}
      {cambio.isSuccess && (
        <Mensaje tipo="exito">
          {cambio.data.correoActivo
            ? 'Listo: los próximos avisos también te llegarán por correo.'
            : 'Listo: los próximos avisos solo quedarán en esta bandeja.'}
        </Mensaje>
      )}
      {cambio.isError && <Mensaje tipo="error">{mensajeDeError(cambio.error)}</Mensaje>}
    </section>
  )
}

function TarjetaNotificacion({
  notificacion,
  onLeida,
}: {
  notificacion: Notificacion
  onLeida: () => void
}) {
  const lectura = useMutation({
    mutationFn: () => marcarLeida(notificacion.id),
    onSuccess: onLeida,
  })

  return (
    <li
      className={`space-y-2 rounded-xl border p-5 ${
        notificacion.esLeida ? 'border-borde bg-superficie' : 'border-acento/40 bg-acento/5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold">
            {!notificacion.esLeida && (
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-acento" />
            )}
            {notificacion.asunto}
            {!notificacion.esLeida && <span className="sr-only">(sin leer)</span>}
          </p>
          <p className="mt-0.5 text-sm text-texto-suave">
            {formatearFecha(notificacion.fechaCreacionUtc)}
          </p>
        </div>
        {notificacion.esLeida ? (
          notificacion.fechaLecturaUtc && (
            <span className="text-sm text-texto-suave">
              Leída el {formatearFecha(notificacion.fechaLecturaUtc)}
            </span>
          )
        ) : (
          <Boton
            variante="secundario"
            cargando={lectura.isPending}
            onClick={() => lectura.mutate()}
          >
            Marcar como leída
          </Boton>
        )}
      </div>
      <p className="text-[15px] whitespace-pre-line text-texto-claro">{notificacion.mensaje}</p>
      {lectura.isError && <Mensaje tipo="error">{mensajeDeError(lectura.error)}</Mensaje>}
    </li>
  )
}

// RF-NOT-04, RF-NOT-05, RF-NOT-07
export function Notificaciones() {
  const clienteConsultas = useQueryClient()
  const [soloNoLeidas, setSoloNoLeidas] = useState(false)
  const consulta = useBandeja(soloNoLeidas)

  const actualizar = () =>
    void clienteConsultas.invalidateQueries({ queryKey: CLAVE_NOTIFICACIONES })

  const todasLeidas = useMutation({
    mutationFn: async (pendientes: Notificacion[]) => {
      for (const notificacion of pendientes) await marcarLeida(notificacion.id)
    },
    onSettled: actualizar,
  })

  const sinLeer = consulta.data?.notificaciones.filter((n) => !n.esLeida) ?? []

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Notificaciones</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Los avisos de tus solicitudes de permiso y de tus órdenes, del más reciente al más
          antiguo.
        </p>
      </div>

      <PreferenciaCorreo />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Qué mostrar" className="flex gap-1">
          <button
            type="button"
            aria-pressed={!soloNoLeidas}
            onClick={() => setSoloNoLeidas(false)}
            className={estiloFiltro(!soloNoLeidas)}
          >
            Todas
          </button>
          <button
            type="button"
            aria-pressed={soloNoLeidas}
            onClick={() => setSoloNoLeidas(true)}
            className={estiloFiltro(soloNoLeidas)}
          >
            Sin leer
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {consulta.data && (
            <span className="text-sm text-texto-suave">
              {textoNoLeidas(consulta.data.noLeidas)}
            </span>
          )}
          {sinLeer.length > 1 && (
            <Boton
              variante="secundario"
              cargando={todasLeidas.isPending}
              onClick={() => todasLeidas.mutate(sinLeer)}
            >
              Marcar todas como leídas
            </Boton>
          )}
        </div>
      </div>

      {todasLeidas.isError && <Mensaje tipo="error">{mensajeDeError(todasLeidas.error)}</Mensaje>}

      {consulta.isPending ? (
        <Cargando texto="Cargando tus notificaciones…" />
      ) : consulta.isError ? (
        <div className="space-y-4">
          <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
          <Boton variante="secundario" onClick={() => consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : consulta.data.notificaciones.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">
            {soloNoLeidas ? 'No tienes avisos sin leer.' : 'Todavía no tienes avisos.'}
          </p>
          <p className="mt-1 text-sm text-texto-suave">
            Aquí llegan, por ejemplo, la respuesta a una solicitud de permiso o el aviso de que tu
            equipo pasó a pruebas o está listo.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {consulta.data.notificaciones.map((notificacion) => (
            <TarjetaNotificacion
              key={notificacion.id}
              notificacion={notificacion}
              onLeida={actualizar}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
