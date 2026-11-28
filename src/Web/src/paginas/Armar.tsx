import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { listarComponentes, type Componente } from '../api/componentes'
import { mensajeDeError } from '../api/errores'
import { cotizarOrden, validarArmado, type OrdenDetalle } from '../api/ordenes'
import {
  ARMADO_VACIO,
  cambiarCantidad,
  deCategoria,
  elegirCpu,
  elegirPlaca,
  lineasDelArmado,
  modulosDeMemoria,
  opcionesDeFuente,
  opcionesDeMemoria,
  opcionesDePlaca,
  piezasDelArmado,
  ranurasDisponibles,
  type Armado,
} from '../armador/armado'
import { OpcionesConCantidad, OpcionesUnicas } from '../armador/Opciones'
import { ResumenArmado } from '../armador/ResumenArmado'
import { formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloBotonPrimario, estiloBotonSecundario } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'

const PASOS = [
  { id: 'cpu', titulo: 'Procesador' },
  { id: 'placa', titulo: 'Placa base' },
  { id: 'extras', titulo: 'Memoria, gráfica y almacenamiento' },
  { id: 'fuente', titulo: 'Fuente de poder' },
  { id: 'resumen', titulo: 'Revisar y cotizar' },
] as const

type Paso = (typeof PASOS)[number]['id']

function pasoListo(paso: Paso, armado: Armado) {
  if (paso === 'cpu') return armado.cpu !== null
  if (paso === 'placa') return armado.placa !== null
  if (paso === 'fuente') return armado.fuente !== null
  return false
}

function Confirmacion({ orden, onOtra }: { orden: OrdenDetalle; onOtra: () => void }) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Orden cotizada</h1>
      <Mensaje tipo="exito">
        Tu orden <span className="font-mono font-semibold">{orden.codigoSeguimiento}</span> quedó en
        estado {orden.estado}. El taller la revisará e iniciará el armado.
      </Mensaje>
      <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
        <ul className="space-y-2 text-sm">
          {orden.detalles.map((detalle) => (
            <li key={detalle.componenteId} className="flex justify-between gap-3">
              <span>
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
        <div className="flex items-baseline justify-between border-t border-borde pt-3">
          <span className="text-sm text-texto-suave">Total (USD)</span>
          <span className="font-mono text-2xl font-semibold">
            {formatearPrecio(orden.costoTotal)}
          </span>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">
        <Link to="/mis-ordenes" className={estiloBotonPrimario}>
          Ver mis órdenes
        </Link>
        <button type="button" onClick={onOtra} className={estiloBotonSecundario}>
          Armar otra PC
        </button>
      </div>
    </div>
  )
}

function ContenidoDelPaso({
  paso,
  componentes,
  armado,
  consumoWatts,
  onCambio,
}: {
  paso: Paso
  componentes: Componente[]
  armado: Armado
  consumoWatts: number
  onCambio: (armado: Armado) => void
}) {
  const cambiarExtra = (id: string, cantidad: number) =>
    onCambio(cambiarCantidad(armado, id, cantidad))

  switch (paso) {
    case 'cpu':
      return (
        <OpcionesUnicas
          grupo="Procesador"
          opciones={deCategoria(componentes, 'Cpu').map((componente) => ({
            componente,
            motivo: null,
          }))}
          elegida={armado.cpu}
          onElegir={(id) => onCambio(elegirCpu(componentes, armado, id))}
        />
      )
    case 'placa':
      return (
        <OpcionesUnicas
          grupo="Placa base"
          opciones={opcionesDePlaca(componentes, armado.cpu)}
          elegida={armado.placa}
          onElegir={(id) => onCambio(elegirPlaca(componentes, armado, id))}
        />
      )
    case 'extras': {
      const ranuras = ranurasDisponibles(componentes, armado)
      const modulos = modulosDeMemoria(componentes, armado)

      return (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">Memoria RAM</h3>
              {armado.placa && (
                <p className="text-sm text-texto-suave">
                  {modulos} de {ranuras} ranuras ocupadas
                </p>
              )}
            </div>
            <OpcionesConCantidad
              opciones={opcionesDeMemoria(componentes, armado.placa)}
              cantidades={armado.extras}
              limiteDelGrupo={ranuras}
              onCambiar={cambiarExtra}
            />
          </section>
          <section className="space-y-3">
            <h3 className="font-semibold">Tarjeta gráfica</h3>
            <OpcionesConCantidad
              opciones={deCategoria(componentes, 'Gpu').map((componente) => ({
                componente,
                motivo: null,
              }))}
              cantidades={armado.extras}
              onCambiar={cambiarExtra}
            />
          </section>
          <section className="space-y-3">
            <h3 className="font-semibold">Almacenamiento</h3>
            <OpcionesConCantidad
              opciones={deCategoria(componentes, 'Almacenamiento').map((componente) => ({
                componente,
                motivo: null,
              }))}
              cantidades={armado.extras}
              onCambiar={cambiarExtra}
            />
          </section>
        </div>
      )
    }
    case 'fuente':
      return (
        <div className="space-y-3">
          <p className="text-sm text-texto-suave">
            Tu armado consume <span className="font-mono text-texto">{consumoWatts} W</span>. Las
            fuentes que no lo cubren aparecen bloqueadas.
          </p>
          <OpcionesUnicas
            grupo="Fuente de poder"
            opciones={opcionesDeFuente(componentes, consumoWatts)}
            elegida={armado.fuente}
            onElegir={(id) => onCambio({ ...armado, fuente: id })}
          />
        </div>
      )
    case 'resumen':
      return (
        <p className="text-[15px] text-texto-suave">
          Revisa el resumen. Si el servidor confirma que las piezas son compatibles, puedes cotizar;
          para cambiar algo, vuelve a cualquier paso.
        </p>
      )
  }
}

// FN-01, RF-NEG-06
export function Armar() {
  const [armado, setArmado] = useState<Armado>(ARMADO_VACIO)
  const [paso, setPaso] = useState<Paso>('cpu')
  const tituloRef = useRef<HTMLHeadingElement>(null)

  const catalogo = useQuery({ queryKey: ['componentes'], queryFn: listarComponentes })
  const lineas = lineasDelArmado(armado)
  const validacion = useQuery({
    queryKey: ['validar-armado', lineas],
    queryFn: ({ signal }) => validarArmado(lineas, signal),
    enabled: lineas.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  })
  const cotizacion = useMutation({ mutationFn: () => cotizarOrden(lineas) })

  const irA = (destino: Paso) => {
    setPaso(destino)
    requestAnimationFrame(() => tituloRef.current?.focus())
  }

  const cambiar = (nuevo: Armado) => {
    cotizacion.reset()
    setArmado(nuevo)
  }

  if (catalogo.isPending) return <Cargando texto="Cargando los componentes…" />

  if (catalogo.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Armar mi PC</h1>
        <Mensaje tipo="error">{mensajeDeError(catalogo.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => catalogo.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  if (cotizacion.isSuccess)
    return (
      <Confirmacion
        orden={cotizacion.data}
        onOtra={() => {
          cotizacion.reset()
          setArmado(ARMADO_VACIO)
          setPaso('cpu')
        }}
      />
    )

  const componentes = catalogo.data
  const indice = PASOS.findIndex((p) => p.id === paso)
  const actual = PASOS[indice]
  const vigente = lineas.length > 0 && !validacion.isPlaceholderData ? validacion.data : undefined
  const consumoWatts =
    vigente?.consumoWatts ??
    piezasDelArmado(componentes, armado).reduce(
      (suma, p) => suma + p.componente.consumoWatts * p.cantidad,
      0,
    )
  const puedeCotizar =
    vigente?.esCompatible === true && !validacion.isFetching && !cotizacion.isPending
  const errorValidacion = validacion.isError ? mensajeDeError(validacion.error) : null
  const siguiente = PASOS[indice + 1]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Armar mi PC</h1>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Elige las piezas paso a paso; cada cambio se revisa en el servidor antes de cotizar.
        </p>
      </div>

      <nav aria-label="Pasos del armado">
        <ol className="flex gap-2 overflow-x-auto pb-1">
          {PASOS.map((p, i) => {
            const activo = p.id === paso
            const listo = pasoListo(p.id, armado)

            return (
              <li key={p.id} className="shrink-0">
                <button
                  type="button"
                  aria-current={activo ? 'step' : undefined}
                  onClick={() => irA(p.id)}
                  className={`flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                    activo
                      ? 'border-acento bg-acento text-sobre-acento'
                      : 'border-borde-fuerte bg-superficie-2 text-texto-claro hover:border-acento/60'
                  }`}
                >
                  <span className="font-mono">{listo && !activo ? '✓' : i + 1}</span>
                  {p.titulo}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <section aria-labelledby="titulo-paso" className="space-y-4">
          <h2
            id="titulo-paso"
            ref={tituloRef}
            tabIndex={-1}
            className="text-xl font-semibold outline-none"
          >
            {indice + 1}. {actual.titulo}
            {actual.id === 'extras' && (
              <span className="ml-2 text-sm font-normal text-texto-suave">(opcional)</span>
            )}
          </h2>

          <ContenidoDelPaso
            paso={paso}
            componentes={componentes}
            armado={armado}
            consumoWatts={consumoWatts}
            onCambio={cambiar}
          />

          <div className="flex flex-wrap gap-2 pt-2">
            {indice > 0 && (
              <Boton variante="secundario" onClick={() => irA(PASOS[indice - 1].id)}>
                Anterior
              </Boton>
            )}
            {siguiente && <Boton onClick={() => irA(siguiente.id)}>Continuar</Boton>}
          </div>
        </section>

        <div className="space-y-3 xl:sticky xl:top-6">
          {cotizacion.isError && <Mensaje tipo="error">{mensajeDeError(cotizacion.error)}</Mensaje>}
          <ResumenArmado
            piezas={piezasDelArmado(componentes, armado)}
            validacion={lineas.length > 0 ? validacion.data : undefined}
            error={errorValidacion}
            validando={validacion.isFetching}
            puedeCotizar={puedeCotizar}
            cotizando={cotizacion.isPending}
            onCotizar={() => cotizacion.mutate()}
          />
        </div>
      </div>
    </div>
  )
}
