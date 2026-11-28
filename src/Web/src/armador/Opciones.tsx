import type { Componente } from '../api/componentes'
import { FotoComponente } from '../catalogo/FotoComponente'
import { formatearPrecio } from '../catalogo/formato'
import { CANTIDAD_MAXIMA, type Opcion } from './armado'

function DatoTecnico({ componente }: { componente: Componente }) {
  const partes = [componente.socketOInterfaz]

  if (componente.potenciaWatts !== null) partes.push(`${componente.potenciaWatts} W`)
  else if (componente.consumoWatts > 0) partes.push(`${componente.consumoWatts} W`)

  if (componente.tipoMemoria) partes.push(componente.tipoMemoria)
  if (componente.ranurasMemoria !== null) partes.push(`${componente.ranurasMemoria} ranuras`)

  return <span className="font-mono">{partes.join(' · ')}</span>
}

function Descripcion({ opcion }: { opcion: Opcion }) {
  const { componente, motivo } = opcion

  return (
    <div className="min-w-0 flex-1">
      <p className="leading-snug font-semibold text-balance">{componente.nombre}</p>
      <p className="mt-0.5 text-sm text-texto-suave">
        {componente.fabricante} · <DatoTecnico componente={componente} />
      </p>
      {motivo && <p className="mt-1 text-sm text-aviso">{motivo}</p>}
      {componente.stockDisponible === 0 && (
        <p className="mt-1 text-sm text-error">
          Agotado: el taller confirma las existencias al iniciar el armado.
        </p>
      )}
    </div>
  )
}

const estiloTarjeta = (elegida: boolean, bloqueada: boolean, seElige = true) =>
  `flex flex-wrap items-center gap-3 rounded-xl border p-3 transition-colors sm:flex-nowrap ${
    elegida ? 'border-acento bg-acento/8' : 'border-borde bg-superficie'
  } ${bloqueada ? 'opacity-60' : 'hover:border-borde-fuerte'} ${
    seElige ? (bloqueada ? 'cursor-not-allowed' : 'cursor-pointer') : ''
  }`

// FN-01
export function OpcionesUnicas({
  grupo,
  opciones,
  elegida,
  onElegir,
}: {
  grupo: string
  opciones: Opcion[]
  elegida: string | null
  onElegir: (id: string) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{grupo}</legend>
      {opciones.map((opcion) => {
        const { componente } = opcion
        const esLaElegida = componente.id === elegida
        const bloqueada = opcion.motivo !== null && !esLaElegida

        return (
          <label key={componente.id} className={estiloTarjeta(esLaElegida, bloqueada)}>
            <input
              type="radio"
              name={grupo}
              checked={esLaElegida}
              disabled={bloqueada}
              onChange={() => onElegir(componente.id)}
              className="size-4 shrink-0 accent-acento"
            />
            <FotoComponente componente={componente} className="aspect-[16/9] w-20 shrink-0" />
            <Descripcion opcion={opcion} />
            <p className="w-full text-right font-mono font-semibold sm:w-auto">
              {formatearPrecio(componente.precio)}
            </p>
          </label>
        )
      })}
    </fieldset>
  )
}

const estiloPaso =
  'flex size-9 items-center justify-center rounded-lg border border-borde-fuerte bg-superficie-2 text-lg font-semibold text-texto hover:border-acento/60 disabled:cursor-not-allowed disabled:opacity-40'

// FN-01
export function OpcionesConCantidad({
  opciones,
  cantidades,
  limiteDelGrupo,
  onCambiar,
}: {
  opciones: Opcion[]
  cantidades: Record<string, number>
  limiteDelGrupo?: number
  onCambiar: (id: string, cantidad: number) => void
}) {
  const totalDelGrupo = opciones.reduce((suma, o) => suma + (cantidades[o.componente.id] ?? 0), 0)
  const grupoLleno = limiteDelGrupo !== undefined && totalDelGrupo >= limiteDelGrupo

  return (
    <ul className="space-y-2">
      {opciones.map((opcion) => {
        const { componente } = opcion
        const cantidad = cantidades[componente.id] ?? 0
        const puedeSumar = opcion.motivo === null && !grupoLleno && cantidad < CANTIDAD_MAXIMA

        return (
          <li
            key={componente.id}
            className={estiloTarjeta(cantidad > 0, opcion.motivo !== null && cantidad === 0, false)}
          >
            <FotoComponente componente={componente} className="aspect-[16/9] w-20 shrink-0" />
            <Descripcion opcion={opcion} />
            <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
              <p className="font-mono font-semibold">{formatearPrecio(componente.precio)}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Quitar una unidad de ${componente.nombre}`}
                  disabled={cantidad === 0}
                  onClick={() => onCambiar(componente.id, cantidad - 1)}
                  className={estiloPaso}
                >
                  −
                </button>
                <output
                  aria-label={`Cantidad de ${componente.nombre}`}
                  className="w-6 text-center font-mono font-semibold"
                >
                  {cantidad}
                </output>
                <button
                  type="button"
                  aria-label={`Agregar una unidad de ${componente.nombre}`}
                  disabled={!puedeSumar}
                  onClick={() => onCambiar(componente.id, cantidad + 1)}
                  className={estiloPaso}
                >
                  +
                </button>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
