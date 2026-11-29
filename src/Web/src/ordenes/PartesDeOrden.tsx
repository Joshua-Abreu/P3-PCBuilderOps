import type { DetalleOrden, OrdenDetalle, PruebaOrden } from '../api/ordenes'
import { formatearFecha, formatearPrecio } from '../catalogo/formato'
import { lineaDeEstados } from './estados'

// FN-05, RF-NEG-03
export function LineaDeEstados({ orden }: { orden: OrdenDetalle }) {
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
export function ListaPruebas({
  pruebas,
  mensajeVacio,
}: {
  pruebas: PruebaOrden[]
  mensajeVacio: string
}) {
  if (pruebas.length === 0) return <p className="text-sm text-texto-suave">{mensajeVacio}</p>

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

// FN-05
export function ListaComponentes({ detalles }: { detalles: DetalleOrden[] }) {
  return (
    <ul className="divide-y divide-borde text-sm">
      {detalles.map((detalle) => (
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
  )
}
