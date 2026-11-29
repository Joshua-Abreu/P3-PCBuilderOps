import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { mensajeDeError } from '../api/errores'
import { listarOrdenesTaller } from '../api/taller'
import { formatearFecha, formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { EstadoOrden } from '../ordenes/EstadoOrden'
import { ESTADOS_ORDEN } from '../ordenes/estados'
import { esAdministrador } from '../sesion/acceso'
import { useSesion } from '../sesion/contexto'
import { contarPorEstado, filtrarTaller } from '../taller/taller'

const estiloFiltro = (activo: boolean) =>
  `h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
    activo
      ? 'border-acento bg-acento text-sobre-acento'
      : 'border-borde-fuerte bg-superficie-2 text-texto-claro hover:border-acento/60 hover:text-texto'
  }`

// RF-GP-05, FN-03, FN-04
export function Taller() {
  const { usuario } = useSesion()
  const consulta = useQuery({ queryKey: ['taller', 'ordenes'], queryFn: listarOrdenesTaller })
  const [estado, setEstado] = useState('')
  const [soloMias, setSoloMias] = useState(false)
  const admin = usuario !== null && esAdministrador(usuario)

  if (!usuario) return null

  if (consulta.isPending) return <Cargando texto="Cargando el taller…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Taller</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  const cuenta = contarPorEstado(consulta.data)
  const ordenes = filtrarTaller(consulta.data, { estado, soloMias }, usuario.id)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Taller</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Todas las órdenes del taller, de la más reciente a la más antigua.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-borde bg-superficie p-4">
        <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={estado === ''}
            className={estiloFiltro(estado === '')}
            onClick={() => setEstado('')}
          >
            Todas <span className="font-mono">{consulta.data.length}</span>
          </button>
          {ESTADOS_ORDEN.map(({ valor, etiqueta }) => (
            <button
              key={valor}
              type="button"
              aria-pressed={estado === valor}
              className={estiloFiltro(estado === valor)}
              onClick={() => setEstado(valor)}
            >
              {etiqueta} <span className="font-mono">{cuenta[valor] ?? 0}</span>
            </button>
          ))}
        </div>
        {!admin && (
          <label className="ml-auto flex items-center gap-2 text-sm text-texto-claro">
            <input
              type="checkbox"
              checked={soloMias}
              onChange={(evento) => setSoloMias(evento.target.checked)}
              className="size-[18px] accent-acento"
            />
            Solo las asignadas a mí
          </label>
        )}
      </div>

      {ordenes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">No hay órdenes con este filtro.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {ordenes.map((orden) => (
            <li key={orden.id}>
              <Link
                to={`/taller/${orden.id}`}
                className="grid gap-3 rounded-xl border border-borde bg-superficie p-4 transition-colors hover:border-acento/60 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-acento-texto">
                    {orden.codigoSeguimiento}
                  </p>
                  <p className="mt-0.5 text-sm text-texto-suave">
                    {orden.clienteNombre} · cotizada el {formatearFecha(orden.fechaCreacionUtc)}
                  </p>
                  <p className="mt-0.5 text-sm text-texto-suave">
                    {orden.tecnicoNombre
                      ? `Técnico: ${orden.tecnicoNombre}`
                      : 'Sin técnico asignado'}
                    {orden.tecnicoAsignadoId === usuario.id && (
                      <span className="ml-2 text-acento-texto">(tuya)</span>
                    )}
                  </p>
                </div>
                <EstadoOrden estado={orden.estado} />
                <p className="font-mono text-lg font-semibold sm:text-right">
                  {formatearPrecio(orden.costoTotal)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
