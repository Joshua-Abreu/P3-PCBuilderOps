import type { ValidacionArmado } from '../api/ordenes'
import { formatearPrecio } from '../catalogo/formato'
import { Boton } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import type { PiezaDelResumen } from './armado'

const NOMBRE_FALTANTE: Record<string, string> = {
  Cpu: 'la CPU',
  PlacaBase: 'la placa base',
  Fuente: 'la fuente de poder',
}

const listar = (partes: string[]) =>
  partes.length <= 1
    ? (partes[0] ?? '')
    : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`

function Veredicto({ validacion, error }: { validacion?: ValidacionArmado; error: string | null }) {
  if (error) return <Mensaje tipo="error">{error}</Mensaje>
  if (!validacion) return <Mensaje>Elige la CPU para empezar.</Mensaje>

  return (
    <div className="space-y-2">
      {validacion.faltantes.length > 0 && (
        <Mensaje>
          Falta elegir {listar(validacion.faltantes.map((f) => NOMBRE_FALTANTE[f] ?? f))}.
        </Mensaje>
      )}
      {validacion.problemas.map((problema) => (
        <Mensaje key={problema} tipo="error">
          {problema}
        </Mensaje>
      ))}
      {validacion.advertencias.map((advertencia) => (
        <p
          key={advertencia}
          className="rounded-lg border border-aviso/40 bg-aviso/10 px-4 py-3 text-sm leading-relaxed text-aviso"
        >
          {advertencia}
        </p>
      ))}
      {validacion.esCompatible && <Mensaje tipo="exito">Las piezas son compatibles.</Mensaje>}
    </div>
  )
}

// FN-01
export function ResumenArmado({
  piezas,
  validacion,
  error,
  validando,
  puedeCotizar,
  cotizando,
  onCotizar,
}: {
  piezas: PiezaDelResumen[]
  validacion?: ValidacionArmado
  error: string | null
  validando: boolean
  puedeCotizar: boolean
  cotizando: boolean
  onCotizar: () => void
}) {
  const totalLocal = piezas.reduce((suma, p) => suma + p.componente.precio * p.cantidad, 0)

  return (
    <aside
      aria-label="Resumen del armado"
      className="space-y-4 rounded-xl border border-borde bg-superficie p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Tu armado</h2>
        {validando && <span className="text-sm text-texto-suave">Revisando…</span>}
      </div>

      {piezas.length === 0 ? (
        <p className="text-sm text-texto-suave">Todavía no elegiste piezas.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {piezas.map(({ componente, cantidad }) => (
            <li key={componente.id} className="flex justify-between gap-3">
              <span className="min-w-0">
                {cantidad > 1 && <span className="font-mono text-texto-suave">{cantidad}× </span>}
                {componente.nombre}
              </span>
              <span className="shrink-0 font-mono">
                {formatearPrecio(componente.precio * cantidad)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <dl className="grid grid-cols-2 gap-2 border-t border-borde pt-4 text-sm">
        <div className="rounded-lg bg-superficie-2 px-3 py-2.5">
          <dt className="text-xs text-texto-suave">Consumo</dt>
          <dd className="mt-0.5 font-mono font-medium">{validacion?.consumoWatts ?? 0} W</dd>
        </div>
        <div className="rounded-lg bg-superficie-2 px-3 py-2.5">
          <dt className="text-xs text-texto-suave">Fuente</dt>
          <dd className="mt-0.5 font-mono font-medium">
            {validacion?.potenciaWatts ? `${validacion.potenciaWatts} W` : 'Sin elegir'}
          </dd>
        </div>
      </dl>

      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-texto-suave">Total (USD)</span>
        <span className="font-mono text-2xl font-semibold">
          {formatearPrecio(validacion?.total ?? totalLocal)}
        </span>
      </div>

      <Veredicto validacion={validacion} error={error} />

      <Boton className="w-full" disabled={!puedeCotizar} cargando={cotizando} onClick={onCotizar}>
        Cotizar
      </Boton>
      <p className="text-xs leading-relaxed text-texto-suave">
        Cotizar crea la orden; el taller reserva las piezas cuando inicia el armado.
      </p>
    </aside>
  )
}
