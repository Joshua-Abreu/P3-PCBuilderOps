import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { mensajeDeError } from '../api/errores'
import type { OrdenDetalle } from '../api/ordenes'
import { entregarOrden, listarTecnicos, obtenerOrdenTaller, pasarAPruebas } from '../api/taller'
import { formatearFecha, formatearPrecio } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloEnlace } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { EstadoOrden } from '../ordenes/EstadoOrden'
import { LineaDeEstados, ListaComponentes, ListaPruebas } from '../ordenes/PartesDeOrden'
import { esAdministrador } from '../sesion/acceso'
import { useSesion } from '../sesion/contexto'
import { AsignarTecnico } from '../taller/AsignarTecnico'
import { FormularioPrueba } from '../taller/FormularioPrueba'
import { accionesVisibles } from '../taller/taller'

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}

// FN-02 a FN-04, RF-GP-05
export function OrdenTaller() {
  const { id = '' } = useParams()
  const { usuario } = useSesion()
  const clienteConsultas = useQueryClient()
  const [aviso, setAviso] = useState<string | null>(null)
  const admin = usuario !== null && esAdministrador(usuario)
  const clave = ['taller', 'orden', id]

  const consulta = useQuery({ queryKey: clave, queryFn: () => obtenerOrdenTaller(id) })
  const tecnicos = useQuery({
    queryKey: ['taller', 'tecnicos'],
    queryFn: listarTecnicos,
    enabled: admin && consulta.data?.estado === 'Cotizada',
  })

  const actualizar = (orden: OrdenDetalle, texto: string) => {
    clienteConsultas.setQueryData(clave, orden)
    void clienteConsultas.invalidateQueries({ queryKey: ['taller', 'ordenes'] })
    setAviso(texto)
  }

  const paso = useMutation({
    mutationFn: () => pasarAPruebas(id),
    onSuccess: (orden) => actualizar(orden, 'La orden pasó a pruebas. Se avisó al cliente.'),
  })
  const entrega = useMutation({
    mutationFn: () => entregarOrden(id),
    onSuccess: (orden) => actualizar(orden, 'La orden quedó entregada. Se avisó al cliente.'),
  })

  if (consulta.isPending) return <Cargando texto="Cargando la orden…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Orden del taller</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Link to="/taller" className={`text-sm ${estiloEnlace}`}>
          Volver al taller
        </Link>
      </div>
    )

  const orden = consulta.data
  const acciones = accionesVisibles(orden.estado, admin)
  const ultimaPrueba = orden.pruebas.at(-1)
  const puedeEntregar = ultimaPrueba?.esAprobada === true
  const errorAccion = paso.error ?? entrega.error

  return (
    <div className="space-y-6">
      <div>
        <Link to="/taller" className={`text-sm ${estiloEnlace}`}>
          ← Taller
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-3xl font-bold tracking-tight">{orden.codigoSeguimiento}</h1>
          <EstadoOrden estado={orden.estado} />
        </div>
        <p className="mt-1.5 text-[15px] text-texto-suave">
          Cliente: {orden.clienteNombre} · cotizada el {formatearFecha(orden.fechaCreacionUtc)} ·{' '}
          {orden.tecnicoNombre ? `Técnico: ${orden.tecnicoNombre}` : 'Sin técnico asignado'}
        </p>
      </div>

      {aviso && <Mensaje tipo="exito">{aviso}</Mensaje>}
      {errorAccion && <Mensaje tipo="error">{mensajeDeError(errorAccion)}</Mensaje>}

      <Tarjeta titulo="Seguimiento">
        <LineaDeEstados orden={orden} />
      </Tarjeta>

      {acciones.asignar && (
        <Tarjeta titulo="Asignar técnico e iniciar el armado">
          {tecnicos.isPending ? (
            <Cargando texto="Cargando los técnicos…" />
          ) : tecnicos.isError ? (
            <Mensaje tipo="error">{mensajeDeError(tecnicos.error)}</Mensaje>
          ) : (
            <AsignarTecnico
              ordenId={orden.id}
              tecnicos={tecnicos.data}
              onAsignada={(actualizada) =>
                actualizar(actualizada, `Armado iniciado con ${actualizada.tecnicoNombre}.`)
              }
            />
          )}
        </Tarjeta>
      )}

      {acciones.pasarAPruebas && (
        <Tarjeta titulo="Armado">
          <p className="text-sm text-texto-claro">
            Cuando termines de armar el equipo, pásalo a pruebas. El cliente recibe un aviso.
          </p>
          <Boton
            cargando={paso.isPending}
            onClick={() => {
              setAviso(null)
              paso.mutate()
            }}
          >
            Pasar a pruebas
          </Boton>
        </Tarjeta>
      )}

      {acciones.registrarPrueba && (
        <Tarjeta titulo="Registrar una prueba de rendimiento">
          <FormularioPrueba
            ordenId={orden.id}
            onRegistrada={(actualizada) =>
              actualizar(
                actualizada,
                actualizada.pruebas.at(-1)?.esAprobada
                  ? 'Prueba aprobada registrada. Ya puedes entregar la orden.'
                  : 'Prueba reprobada registrada. Corrige el equipo y registra otra.',
              )
            }
          />
        </Tarjeta>
      )}

      {acciones.entregar && (
        <Tarjeta titulo="Entrega">
          <p className="text-sm text-texto-claro">
            Solo se entrega si la prueba más reciente está aprobada.
          </p>
          {!puedeEntregar && (
            <Mensaje>
              {ultimaPrueba
                ? 'La prueba más reciente está reprobada: registra una nueva prueba aprobada.'
                : 'Todavía no hay pruebas registradas.'}
            </Mensaje>
          )}
          <Boton
            disabled={!puedeEntregar}
            cargando={entrega.isPending}
            onClick={() => {
              setAviso(null)
              entrega.mutate()
            }}
          >
            Entregar
          </Boton>
        </Tarjeta>
      )}

      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <Tarjeta titulo="Componentes">
          <ListaComponentes detalles={orden.detalles} />
          <div className="flex items-baseline justify-between border-t border-borde pt-3">
            <span className="text-sm text-texto-suave">Total (USD)</span>
            <span className="font-mono text-xl font-semibold">
              {formatearPrecio(orden.costoTotal)}
            </span>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Pruebas de rendimiento">
          <ListaPruebas
            pruebas={orden.pruebas}
            mensajeVacio="Todavía no hay pruebas. Se registran cuando la orden está en pruebas."
          />
        </Tarjeta>
      </div>
    </div>
  )
}
