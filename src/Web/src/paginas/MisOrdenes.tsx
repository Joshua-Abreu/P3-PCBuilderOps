import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { mensajeDeError } from '../api/errores'
import { listarMisOrdenes } from '../api/ordenes'
import { formatearFecha, formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloBotonPrimario, estiloBotonSecundario } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { EstadoOrden } from '../ordenes/EstadoOrden'

// FN-05, RF-NEG-06
export function MisOrdenes() {
  const consulta = useQuery({ queryKey: ['ordenes', 'mias'], queryFn: listarMisOrdenes })

  if (consulta.isPending) return <Cargando texto="Cargando tus órdenes…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Mis órdenes</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  const ordenes = consulta.data

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mis órdenes</h1>
          <p className="mt-1.5 text-[15px] text-texto-suave">
            {ordenes.length === 1 ? '1 orden' : `${ordenes.length} órdenes`}, de la más reciente a
            la más antigua
          </p>
        </div>
        <Link to="/armar" className={estiloBotonPrimario}>
          Armar otra PC
        </Link>
      </div>

      {ordenes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">Todavía no tienes órdenes.</p>
          <p className="mt-1 text-sm text-texto-suave">
            Arma tu PC y cotízala para que el taller la prepare.
          </p>
          <Link to="/armar" className={`mt-4 ${estiloBotonSecundario}`}>
            Armar mi PC
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {ordenes.map((orden) => (
            <li key={orden.id}>
              <Link
                to={`/mis-ordenes/${orden.id}`}
                className="grid gap-3 rounded-xl border border-borde bg-superficie p-4 transition-colors hover:border-acento/60 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-acento-texto">
                    {orden.codigoSeguimiento}
                  </p>
                  <p className="mt-0.5 text-sm text-texto-suave">
                    Cotizada el {formatearFecha(orden.fechaCreacionUtc)}
                    {orden.tecnicoNombre && ` · Técnico: ${orden.tecnicoNombre}`}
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
