import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  aprobarSolicitud,
  listarSolicitudesPendientes,
  obtenerUsuario,
  rechazarSolicitud,
} from '../api/administracion'
import { mensajeDeError } from '../api/errores'
import type { Solicitud } from '../api/permisos'
import { esquemaMotivo, MOTIVO_MAXIMO, type ValoresMotivo } from '../administracion/administracion'
import { formatearFecha } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'

const CLAVE = ['permisos', 'pendientes']

const NOMBRE_PERMISO: Record<string, string> = { OperarTaller: 'Operar el taller' }

function FormularioRechazo({
  solicitudId,
  onRechazada,
  onCancelar,
}: {
  solicitudId: string
  onRechazada: () => void
  onCancelar: () => void
}) {
  const id = useId()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ValoresMotivo>({
    resolver: zodResolver(esquemaMotivo),
    defaultValues: { motivo: '' },
  })

  const enviar = handleSubmit(async ({ motivo }) => {
    try {
      await rechazarSolicitud(solicitudId, motivo.trim())
      onRechazada()
    } catch (error) {
      setError('root', { message: mensajeDeError(error) })
    }
  })

  return (
    <form onSubmit={enviar} noValidate className="space-y-3 border-t border-borde pt-4">
      {errors.root?.message && <Mensaje tipo="error">{errors.root.message}</Mensaje>}
      <div>
        <label htmlFor={id} className="block text-sm font-medium">
          Motivo del rechazo
        </label>
        <textarea
          id={id}
          rows={3}
          maxLength={MOTIVO_MAXIMO}
          aria-invalid={errors.motivo ? true : undefined}
          className={`mt-1.5 block w-full rounded-lg border bg-fondo px-3.5 py-2.5 text-[15px] text-texto outline-none focus:ring-2 ${
            errors.motivo
              ? 'border-error focus:ring-error/25'
              : 'border-borde-fuerte focus:border-acento focus:ring-acento/25'
          }`}
          {...register('motivo')}
        />
        {errors.motivo && <p className="mt-1.5 text-sm text-error">{errors.motivo.message}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" cargando={isSubmitting}>
          Rechazar solicitud
        </Boton>
        <Boton type="button" variante="secundario" onClick={onCancelar}>
          Cancelar
        </Boton>
      </div>
    </form>
  )
}

function TarjetaSolicitud({
  solicitud,
  onResuelta,
}: {
  solicitud: Solicitud
  onResuelta: (texto: string) => void
}) {
  const [rechazando, setRechazando] = useState(false)
  const solicitante = useQuery({
    queryKey: ['usuarios', solicitud.solicitanteId],
    queryFn: () => obtenerUsuario(solicitud.solicitanteId),
    staleTime: 5 * 60 * 1000,
  })
  const nombre = solicitante.data?.nombre ?? 'el solicitante'
  const aprobacion = useMutation({
    mutationFn: () => aprobarSolicitud(solicitud.id),
    onSuccess: () =>
      onResuelta(`Se aprobó el permiso de ${nombre}; ya puede trabajar en el taller.`),
  })

  return (
    <li className="space-y-4 rounded-xl border border-borde bg-superficie p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            {solicitante.isPending
              ? 'Cargando…'
              : (solicitante.data?.nombre ?? 'Usuario no encontrado')}
          </p>
          {solicitante.data && (
            <p className="text-sm break-all text-texto-suave">{solicitante.data.correo}</p>
          )}
          <p className="mt-1 text-sm text-texto-claro">
            Pide: {NOMBRE_PERMISO[solicitud.permiso] ?? solicitud.permiso}{' '}
            <span className="font-mono text-texto-suave">({solicitud.permiso})</span>
          </p>
          <p className="text-sm text-texto-suave">
            Pedida el {formatearFecha(solicitud.fechaCreacionUtc)}
          </p>
        </div>
        {!rechazando && (
          <div className="flex flex-wrap gap-2">
            <Boton cargando={aprobacion.isPending} onClick={() => aprobacion.mutate()}>
              Aprobar
            </Boton>
            <Boton variante="secundario" onClick={() => setRechazando(true)}>
              Rechazar
            </Boton>
          </div>
        )}
      </div>
      {aprobacion.isError && <Mensaje tipo="error">{mensajeDeError(aprobacion.error)}</Mensaje>}
      {rechazando && (
        <FormularioRechazo
          solicitudId={solicitud.id}
          onCancelar={() => setRechazando(false)}
          onRechazada={() => onResuelta(`Se rechazó la solicitud de ${nombre}; verá el motivo.`)}
        />
      )}
    </li>
  )
}

// RF-GP-02 a RF-GP-05, RD-06
export function SolicitudesPendientes() {
  const clienteConsultas = useQueryClient()
  const [aviso, setAviso] = useState<string | null>(null)
  const consulta = useQuery({ queryKey: CLAVE, queryFn: listarSolicitudesPendientes })

  const resuelta = (texto: string) => {
    setAviso(texto)
    void clienteConsultas.invalidateQueries({ queryKey: CLAVE })
    void clienteConsultas.invalidateQueries({ queryKey: ['taller', 'tecnicos'] })
  }

  if (consulta.isPending) return <Cargando texto="Cargando las solicitudes…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Solicitudes de permiso</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  const pendientes = [...consulta.data].sort((a, b) =>
    a.fechaCreacionUtc.localeCompare(b.fechaCreacionUtc),
  )

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Solicitudes de permiso</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Pendientes de resolver, de la más antigua a la más reciente. Al aprobar, el permiso se
          aplica de inmediato y el solicitante recibe un aviso.
        </p>
      </div>

      {aviso && <Mensaje tipo="exito">{aviso}</Mensaje>}

      {pendientes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">No hay solicitudes pendientes.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {pendientes.map((solicitud) => (
            <TarjetaSolicitud key={solicitud.id} solicitud={solicitud} onResuelta={resuelta} />
          ))}
        </ul>
      )}
    </div>
  )
}
