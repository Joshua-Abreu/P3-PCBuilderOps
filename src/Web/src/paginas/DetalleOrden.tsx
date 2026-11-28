import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { mensajeDeError } from '../api/errores'
import { convertirCosto, obtenerMiOrden, type OrdenDetalle, type PruebaOrden } from '../api/ordenes'
import { formatearFecha, formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloEnlace } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { EstadoOrden } from '../ordenes/EstadoOrden'
import { lineaDeEstados } from '../ordenes/estados'

const MONEDAS = [
  { codigo: 'DOP', nombre: 'Peso dominicano' },
  { codigo: 'EUR', nombre: 'Euro' },
  { codigo: 'MXN', nombre: 'Peso mexicano' },
  { codigo: 'COP', nombre: 'Peso colombiano' },
  { codigo: 'GBP', nombre: 'Libra esterlina' },
]

const numero = new Intl.NumberFormat('es-DO', { maximumFractionDigits: 4 })
const enMoneda = (valor: number, moneda: string) =>
  new Intl.NumberFormat('es-DO', { style: 'currency', currency: moneda }).format(valor)

// FN-05, RF-NEG-03
function LineaDeEstados({ orden }: { orden: OrdenDetalle }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-4">
      {lineaDeEstados(orden.historial, orden.estado).map((paso) => (
        <li
          key={paso.estado}
          aria-current={paso.actual ? 'step' : undefined}
          className={`rounded-lg border p-3 ${
            paso.actual
              ? 'border-acento bg-acento/8'
              : paso.alcanzado
                ? 'border-borde bg-superficie-2'
                : 'border-dashed border-borde bg-transparent opacity-60'
          }`}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span
              aria-hidden="true"
              className={`size-2.5 rounded-full ${paso.alcanzado ? 'bg-acento' : 'bg-borde-fuerte'}`}
            />
            {paso.etiqueta}
          </p>
          <p className="mt-1 text-xs text-texto-suave">
            {paso.fechaUtc
              ? formatearFecha(paso.fechaUtc)
              : paso.alcanzado
                ? 'Sin fecha registrada'
                : 'Pendiente'}
          </p>
          {paso.actual && <p className="mt-2 text-sm text-texto-claro">{paso.descripcion}</p>}
        </li>
      ))}
    </ol>
  )
}

// FN-03, FN-05
function Pruebas({ pruebas }: { pruebas: PruebaOrden[] }) {
  if (pruebas.length === 0)
    return (
      <p className="text-sm text-texto-suave">
        Todavía no hay pruebas. El técnico las registra cuando la orden está en pruebas.
      </p>
    )

  return (
    <ul className="space-y-2">
      {[...pruebas].reverse().map((prueba, indice) => (
        <li
          key={prueba.id}
          className="grid gap-2 rounded-lg border border-borde bg-superficie-2 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
        >
          <div>
            <p className="font-medium">
              {prueba.tipoSoftwarePrueba}
              {indice === 0 && (
                <span className="ml-2 text-xs text-texto-suave">(la más reciente)</span>
              )}
            </p>
            <p className="mt-0.5 font-mono text-xs text-texto-suave">
              CPU {prueba.temperaturaMaximaCpu} °C · GPU {prueba.temperaturaMaximaGpu} °C · puntaje{' '}
              {prueba.puntajeBenchmark}
            </p>
            <p className="mt-0.5 text-xs text-texto-suave">
              {formatearFecha(prueba.fechaEjecucionUtc)}
            </p>
          </div>
          <span
            className={`justify-self-start rounded-full border px-2.5 py-0.5 text-xs font-semibold sm:justify-self-end ${
              prueba.esAprobada ? 'border-exito/50 text-exito' : 'border-error/50 text-error'
            }`}
          >
            {prueba.esAprobada ? 'Aprobada' : 'Reprobada'}
          </span>
        </li>
      ))}
    </ul>
  )
}

// FN-01, RF-NEG-06
function Conversion({ orden }: { orden: OrdenDetalle }) {
  const [moneda, setMoneda] = useState('DOP')
  const conversion = useMutation({
    mutationFn: (codigo: string) => convertirCosto(orden.id, codigo),
  })

  const convertir = (evento: FormEvent) => {
    evento.preventDefault()
    conversion.mutate(moneda)
  }

  return (
    <form onSubmit={convertir} className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-texto-suave">
          Convertir a
          <select
            value={moneda}
            onChange={(evento) => {
              setMoneda(evento.target.value)
              conversion.reset()
            }}
            className="h-11 rounded-lg border border-borde-fuerte bg-fondo px-3 text-[15px] text-texto outline-none focus:border-acento focus:ring-2 focus:ring-acento/25"
          >
            {MONEDAS.map(({ codigo, nombre }) => (
              <option key={codigo} value={codigo}>
                {codigo} · {nombre}
              </option>
            ))}
          </select>
        </label>
        <Boton type="submit" variante="secundario" cargando={conversion.isPending}>
          Convertir
        </Boton>
      </div>
      {conversion.isError && <Mensaje tipo="error">{mensajeDeError(conversion.error)}</Mensaje>}
      {conversion.isSuccess && (
        <div className="rounded-lg border border-borde bg-superficie-2 p-3 text-sm">
          <p className="font-mono text-lg font-semibold">
            {enMoneda(conversion.data.costoEnMonedaDestino, conversion.data.monedaDestino)}
          </p>
          <p className="mt-1 text-xs text-texto-suave">
            1 USD = {numero.format(conversion.data.tasa)} {conversion.data.monedaDestino} · tasa de{' '}
            {conversion.data.fuente} del {formatearFecha(conversion.data.tasaActualizadaUtc)}
          </p>
        </div>
      )}
    </form>
  )
}

// FN-05, RF-NEG-06
export function DetalleOrden() {
  const { id = '' } = useParams()
  const consulta = useQuery({ queryKey: ['ordenes', id], queryFn: () => obtenerMiOrden(id) })

  if (consulta.isPending) return <Cargando texto="Cargando la orden…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Orden</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Link to="/mis-ordenes" className={`text-sm ${estiloEnlace}`}>
          Volver a mis órdenes
        </Link>
      </div>
    )

  const orden = consulta.data

  return (
    <div className="space-y-6">
      <div>
        <Link to="/mis-ordenes" className={`text-sm ${estiloEnlace}`}>
          ← Mis órdenes
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-3xl font-bold tracking-tight">{orden.codigoSeguimiento}</h1>
          <EstadoOrden estado={orden.estado} />
        </div>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Cotizada el {formatearFecha(orden.fechaCreacionUtc)} ·{' '}
          {orden.tecnicoNombre ? `Técnico: ${orden.tecnicoNombre}` : 'Todavía sin técnico asignado'}
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
        <h2 className="text-lg font-semibold">Seguimiento</h2>
        <LineaDeEstados orden={orden} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="space-y-6">
          <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
            <h2 className="text-lg font-semibold">Componentes</h2>
            <ul className="divide-y divide-borde text-sm">
              {orden.detalles.map((detalle) => (
                <li key={detalle.componenteId} className="flex justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    {detalle.cantidad > 1 && (
                      <span className="font-mono text-texto-suave">{detalle.cantidad}× </span>
                    )}
                    {detalle.componente}
                  </span>
                  <span className="shrink-0 font-mono">
                    {formatearPrecio(detalle.precioUnitario * detalle.cantidad)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
            <h2 className="text-lg font-semibold">Pruebas de rendimiento</h2>
            <Pruebas pruebas={orden.pruebas} />
          </section>
        </div>

        <section className="space-y-4 rounded-xl border border-borde bg-superficie p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">Costo</h2>
            <span className="font-mono text-2xl font-semibold">
              {formatearPrecio(orden.costoTotal)}
            </span>
          </div>
          <p className="text-xs text-texto-suave">
            Precio de cada pieza al momento de cotizar, en dólares.
          </p>
          <Conversion orden={orden} />
        </section>
      </div>
    </div>
  )
}
