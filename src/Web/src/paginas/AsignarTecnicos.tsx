import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { mensajeDeError } from '../api/errores'
import { listarOrdenesTaller, listarTecnicos } from '../api/taller'
import { formatearFecha, formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloEnlace } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { AsignarTecnico } from '../taller/AsignarTecnico'

// FN-02, RD-06
export function AsignarTecnicos() {
  const clienteConsultas = useQueryClient()
  const [aviso, setAviso] = useState<string | null>(null)
  const ordenes = useQuery({ queryKey: ['taller', 'ordenes'], queryFn: listarOrdenesTaller })
  const tecnicos = useQuery({ queryKey: ['taller', 'tecnicos'], queryFn: listarTecnicos })

  if (ordenes.isPending || tecnicos.isPending) return <Cargando texto="Cargando las órdenes…" />

  const error = ordenes.error ?? tecnicos.error
  if (error)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Asignar técnicos</h1>
        <Mensaje tipo="error">{mensajeDeError(error)}</Mensaje>
        <Boton
          variante="secundario"
          onClick={() => {
            void ordenes.refetch()
            void tecnicos.refetch()
          }}
        >
          Reintentar
        </Boton>
      </div>
    )

  const listaTecnicos = tecnicos.data ?? []
  const cotizadas = (ordenes.data ?? [])
    .filter((o) => o.estado === 'Cotizada')
    .sort((a, b) => a.fechaCreacionUtc.localeCompare(b.fechaCreacionUtc))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Asignar técnicos</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Órdenes cotizadas que esperan técnico, de la más antigua a la más reciente.{' '}
          {listaTecnicos.length === 1
            ? 'Hay 1 técnico disponible.'
            : `Hay ${listaTecnicos.length} técnicos disponibles.`}
        </p>
      </div>

      {aviso && <Mensaje tipo="exito">{aviso}</Mensaje>}

      {cotizadas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">No hay órdenes esperando técnico.</p>
          <Link to="/taller" className={`mt-3 inline-block text-sm ${estiloEnlace}`}>
            Ver todo el taller
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {cotizadas.map((orden) => (
            <li
              key={orden.id}
              className="space-y-4 rounded-xl border border-borde bg-superficie p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/taller/${orden.id}`}
                    className="font-mono font-semibold text-acento-texto hover:underline"
                  >
                    {orden.codigoSeguimiento}
                  </Link>
                  <p className="mt-0.5 text-sm text-texto-suave">
                    {orden.clienteNombre} · cotizada el {formatearFecha(orden.fechaCreacionUtc)}
                  </p>
                </div>
                <p className="font-mono text-lg font-semibold">
                  {formatearPrecio(orden.costoTotal)}
                </p>
              </div>
              <AsignarTecnico
                ordenId={orden.id}
                tecnicos={listaTecnicos}
                onAsignada={(actualizada) => {
                  setAviso(
                    `${actualizada.codigoSeguimiento}: armado iniciado con ${actualizada.tecnicoNombre}.`,
                  )
                  void clienteConsultas.invalidateQueries({ queryKey: ['taller'] })
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
