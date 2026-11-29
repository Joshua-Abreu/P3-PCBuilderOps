import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { mensajeDeError } from '../api/errores'
import {
  reporteFabricantes,
  reporteSolicitudes,
  reporteTiempoEnsamble,
  type Rango,
} from '../api/reportes'
import { formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, Campo } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import {
  ATAJOS,
  esquemaRango,
  etiquetaFecha,
  etiquetaPeriodo,
  formatearMinutos,
  proporcion,
  rangoDeAtajo,
  rangoDeLaUrl,
  tablaSolicitudes,
  type ValoresRango,
} from '../reportes/reportes'
import { cumpleRequisito, esAdministrador } from '../sesion/acceso'
import { useSesion } from '../sesion/contexto'

const celda = 'px-2 py-2.5 text-left sm:px-3'
const celdaNumero = 'px-2 py-2.5 text-right font-mono tabular-nums sm:px-3'

function Barra({ valor, maximo }: { valor: number; maximo: number }) {
  return (
    <div
      aria-hidden="true"
      className="hidden h-1.5 w-full min-w-16 rounded-full bg-superficie-2 sm:block"
    >
      <div
        className="h-1.5 rounded-full bg-acento"
        style={{ width: `${proporcion(valor, maximo)}%` }}
      />
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-lg border border-borde bg-fondo px-4 py-3">
      <p className="text-sm text-texto-suave">{titulo}</p>
      <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums">{valor}</p>
    </div>
  )
}

function SeccionReporte<T>({
  titulo,
  descripcion,
  consulta,
  vacio,
  children,
}: {
  titulo: string
  descripcion: string
  consulta: { isPending: boolean; isError: boolean; error: unknown; data?: T; refetch: () => void }
  vacio: (datos: T) => boolean
  children: (datos: T) => ReactNode
}) {
  return (
    <section className="space-y-4 rounded-xl border border-borde bg-superficie p-5">
      <div>
        <h2 className="text-lg font-semibold">{titulo}</h2>
        <p className="mt-1 text-sm text-texto-suave">{descripcion}</p>
      </div>
      {consulta.isPending ? (
        <Cargando texto="Calculando…" />
      ) : consulta.isError || consulta.data === undefined ? (
        <div className="space-y-3">
          <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
          <Boton variante="secundario" onClick={() => consulta.refetch()}>
            Reintentar
          </Boton>
        </div>
      ) : vacio(consulta.data) ? (
        <p className="rounded-lg border border-dashed border-borde-fuerte p-6 text-center text-sm text-texto-suave">
          No hay datos en este rango de fechas.
        </p>
      ) : (
        children(consulta.data)
      )}
    </section>
  )
}

function Solicitudes({ rango }: { rango: Rango }) {
  const consulta = useQuery({
    queryKey: ['reportes', 'solicitudes', rango],
    queryFn: () => reporteSolicitudes(rango),
  })

  return (
    <SeccionReporte
      titulo="Solicitudes de permiso por estado y mes"
      descripcion="Cuántas solicitudes se crearon cada mes, según su estado actual."
      consulta={consulta}
      vacio={(datos) => datos.total === 0}
    >
      {(datos) => {
        const tabla = tablaSolicitudes(datos.filas)
        return (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Dato titulo="Total" valor={String(datos.total)} />
              <Dato titulo="Pendientes" valor={String(tabla.totales.Pendiente ?? 0)} />
              <Dato titulo="Aplicadas" valor={String(tabla.totales.Aplicada ?? 0)} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-borde text-texto-suave">
                  <tr>
                    <th scope="col" className={celda}>
                      Mes
                    </th>
                    {tabla.estados.map((estado) => (
                      <th key={estado} scope="col" className={`${celdaNumero} font-sans`}>
                        {estado}
                      </th>
                    ))}
                    <th scope="col" className={`${celdaNumero} font-sans`}>
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tabla.meses.map((mes) => (
                    <tr key={mes.periodo} className="border-b border-borde/60">
                      <th scope="row" className={`${celda} font-medium`}>
                        {etiquetaPeriodo(mes.periodo)}
                      </th>
                      {tabla.estados.map((estado) => (
                        <td key={estado} className={celdaNumero}>
                          {mes.cantidades[estado]}
                        </td>
                      ))}
                      <td className={`${celdaNumero} font-semibold`}>{mes.total}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" className={`${celda} font-semibold`}>
                      Total
                    </th>
                    {tabla.estados.map((estado) => (
                      <td key={estado} className={`${celdaNumero} font-semibold`}>
                        {tabla.totales[estado]}
                      </td>
                    ))}
                    <td className={`${celdaNumero} font-semibold`}>{datos.total}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )
      }}
    </SeccionReporte>
  )
}

function Fabricantes({ rango }: { rango: Rango }) {
  const consulta = useQuery({
    queryKey: ['reportes', 'fabricantes', rango],
    queryFn: () => reporteFabricantes(rango),
  })

  return (
    <SeccionReporte
      titulo="Fabricantes por piezas y valor"
      descripcion="Piezas de las órdenes creadas en el rango, agrupadas por fabricante, con su valor al precio cotizado."
      consulta={consulta}
      vacio={(datos) => datos.filas.length === 0}
    >
      {(datos) => {
        const maximo = Math.max(...datos.filas.map((f) => f.unidades))
        return (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Dato titulo="Piezas" valor={String(datos.totalUnidades)} />
              <Dato titulo="Valor" valor={formatearPrecio(datos.totalValorUsd)} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-borde text-texto-suave">
                  <tr>
                    <th scope="col" className={celda}>
                      Fabricante
                    </th>
                    <th scope="col" className={`${celda} w-2/5`}>
                      Piezas
                    </th>
                    <th scope="col" className={`${celdaNumero} font-sans`}>
                      Valor
                    </th>
                    <th scope="col" className={`${celdaNumero} font-sans`}>
                      Órdenes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {datos.filas.map((fila) => (
                    <tr key={fila.fabricante} className="border-b border-borde/60">
                      <th scope="row" className={`${celda} font-medium`}>
                        {fila.fabricante}
                      </th>
                      <td className={celda}>
                        <div className="flex items-center gap-3">
                          <span className="w-8 text-right font-mono tabular-nums">
                            {fila.unidades}
                          </span>
                          <Barra valor={fila.unidades} maximo={maximo} />
                        </div>
                      </td>
                      <td className={celdaNumero}>{formatearPrecio(fila.valorUsd)}</td>
                      <td className={celdaNumero}>{fila.ordenes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      }}
    </SeccionReporte>
  )
}

function TiempoEnsamble({ rango }: { rango: Rango }) {
  const consulta = useQuery({
    queryKey: ['reportes', 'tiempo-ensamble', rango],
    queryFn: () => reporteTiempoEnsamble(rango),
  })

  return (
    <SeccionReporte
      titulo="Tiempo de ensamble por técnico"
      descripcion="Lo que tardó cada orden en armarse, desde que se asignó hasta que pasó a pruebas en el rango."
      consulta={consulta}
      vacio={(datos) => datos.totalOrdenes === 0}
    >
      {(datos) => {
        const maximo = Math.max(...datos.filas.map((f) => f.promedioMinutos))
        return (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Dato titulo="Órdenes armadas" valor={String(datos.totalOrdenes)} />
              <Dato
                titulo="Promedio general"
                valor={
                  datos.promedioGeneralMinutos === null
                    ? '—'
                    : formatearMinutos(datos.promedioGeneralMinutos)
                }
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-borde text-texto-suave">
                  <tr>
                    <th scope="col" className={celda}>
                      Técnico
                    </th>
                    <th scope="col" className={`${celdaNumero} font-sans`}>
                      Órdenes
                    </th>
                    <th scope="col" className={`${celda} w-2/5`}>
                      Promedio
                    </th>
                    <th scope="col" className={`${celdaNumero} font-sans`}>
                      Más rápida
                    </th>
                    <th scope="col" className={`${celdaNumero} font-sans`}>
                      Más lenta
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {datos.filas.map((fila) => (
                    <tr key={fila.tecnicoId} className="border-b border-borde/60">
                      <th scope="row" className={`${celda} font-medium`}>
                        {fila.tecnico || 'Sin nombre'}
                      </th>
                      <td className={celdaNumero}>{fila.ordenes}</td>
                      <td className={celda}>
                        <div className="flex items-center gap-3">
                          <span className="w-20 shrink-0 text-right font-mono tabular-nums">
                            {formatearMinutos(fila.promedioMinutos)}
                          </span>
                          <Barra valor={fila.promedioMinutos} maximo={maximo} />
                        </div>
                      </td>
                      <td className={celdaNumero}>{formatearMinutos(fila.minimoMinutos)}</td>
                      <td className={celdaNumero}>{formatearMinutos(fila.maximoMinutos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      }}
    </SeccionReporte>
  )
}

function FormularioRango({ rango, onCambio }: { rango: Rango; onCambio: (rango: Rango) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresRango>({ resolver: zodResolver(esquemaRango), values: rango })

  return (
    <form
      onSubmit={handleSubmit(onCambio)}
      noValidate
      className="space-y-4 rounded-xl border border-borde bg-superficie p-5"
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <Campo etiqueta="Desde" type="date" error={errors.desde?.message} {...register('desde')} />
        <Campo etiqueta="Hasta" type="date" error={errors.hasta?.message} {...register('hasta')} />
        <Boton type="submit" className="sm:mt-7">
          Consultar
        </Boton>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-texto-suave">Atajos:</span>
        {ATAJOS.map(({ valor, texto }) => (
          <button
            key={valor}
            type="button"
            onClick={() => onCambio(rangoDeAtajo(valor, new Date()))}
            className="rounded-lg border border-borde-fuerte px-3 py-1.5 text-sm text-texto-claro hover:border-acento/60 hover:text-texto"
          >
            {texto}
          </button>
        ))}
      </div>
    </form>
  )
}

// RF-REP-01 a RF-REP-05, RF-NEG-08, RD-06
export function Reportes() {
  const { usuario } = useSesion()
  const [parametros, setParametros] = useSearchParams()
  const [hoy] = useState(() => new Date())
  const rango = useMemo(() => rangoDeLaUrl(parametros, hoy), [parametros, hoy])

  if (!usuario) return null

  const administrador = esAdministrador(usuario)
  const verTiempos = cumpleRequisito(usuario, 'taller')
  const alcance = administrador
    ? 'Con los datos de todo el taller.'
    : verTiempos
      ? 'Con tus solicitudes, las piezas de tus órdenes y el tiempo de las órdenes que armaste.'
      : 'Con tus solicitudes de permiso y las piezas de tus órdenes.'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reportes</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          {alcance} Del {etiquetaFecha(rango.desde)} al {etiquetaFecha(rango.hasta)}, ambos
          incluidos; los días se cuentan en hora UTC.
        </p>
      </div>

      <FormularioRango
        rango={rango}
        onCambio={({ desde, hasta }) => setParametros({ desde, hasta })}
      />

      <Solicitudes rango={rango} />
      <Fabricantes rango={rango} />
      {verTiempos && <TiempoEnsamble rango={rango} />}
    </div>
  )
}
