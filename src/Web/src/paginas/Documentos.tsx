import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type ChangeEvent } from 'react'
import {
  descargarDocumento,
  eliminarDocumento,
  listarDocumentos,
  problemaDeDocumento,
  subirDocumento,
  type Documento,
} from '../api/documentos'
import { mensajeDeError } from '../api/errores'
import { formatearFecha, formatearTamano } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, estiloBotonPrimario } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { esAdministrador } from '../sesion/acceso'
import { useSesion } from '../sesion/contexto'

const CLAVE = ['documentos']

// RF-DOC-03
async function guardarEnElEquipo(documento: Documento) {
  const archivo = await descargarDocumento(documento.id)
  const url = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = documento.nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

function FilaDocumento({
  documento,
  mostrarDueno,
  onEliminado,
}: {
  documento: Documento
  mostrarDueno: boolean
  onEliminado: (nombre: string) => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  const descarga = useMutation({ mutationFn: () => guardarEnElEquipo(documento) })
  const eliminacion = useMutation({
    mutationFn: () => eliminarDocumento(documento.id),
    onSuccess: () => onEliminado(documento.nombre),
  })
  const error = descarga.error ?? eliminacion.error

  return (
    <li className="space-y-3 rounded-xl border border-borde bg-superficie p-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <p className="font-semibold break-all">{documento.nombre}</p>
          <p className="mt-0.5 text-sm text-texto-suave">
            <span className="font-mono">{formatearTamano(documento.tamanoBytes)}</span> · subido el{' '}
            {formatearFecha(documento.fechaSubidaUtc)}
            {mostrarDueno && ` por ${documento.subidoPor}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {confirmar ? (
            <>
              <span className="text-sm text-texto-claro">¿Eliminarlo?</span>
              <Boton
                variante="secundario"
                cargando={eliminacion.isPending}
                onClick={() => eliminacion.mutate()}
              >
                Sí, eliminar
              </Boton>
              <Boton variante="secundario" onClick={() => setConfirmar(false)}>
                Cancelar
              </Boton>
            </>
          ) : (
            <>
              <Boton
                variante="secundario"
                cargando={descarga.isPending}
                onClick={() => descarga.mutate()}
              >
                Descargar
              </Boton>
              <Boton variante="secundario" onClick={() => setConfirmar(true)}>
                Eliminar
              </Boton>
            </>
          )}
        </div>
      </div>
      {error && <Mensaje tipo="error">{mensajeDeError(error)}</Mensaje>}
    </li>
  )
}

// RF-DOC-01 a RF-DOC-04, RD-06
export function Documentos() {
  const { usuario } = useSesion()
  const idArchivo = useId()
  const clienteConsultas = useQueryClient()
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null)
  const consulta = useQuery({ queryKey: CLAVE, queryFn: listarDocumentos })
  const admin = usuario !== null && esAdministrador(usuario)

  const subida = useMutation({
    mutationFn: subirDocumento,
    onSuccess: (documento) => {
      setAviso({ tipo: 'exito', texto: `Se subió ${documento.nombre}.` })
      void clienteConsultas.invalidateQueries({ queryKey: CLAVE })
    },
    onError: (error) => setAviso({ tipo: 'error', texto: mensajeDeError(error) }),
  })

  const elegir = (evento: ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!archivo) return

    const problema = problemaDeDocumento(archivo)
    if (problema) setAviso({ tipo: 'error', texto: problema })
    else subida.mutate(archivo)
  }

  if (consulta.isPending) return <Cargando texto="Cargando los documentos…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Documentos</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {admin ? 'Documentos' : 'Mis documentos'}
          </h1>
          <p className="mt-1.5 text-[15px] text-texto-suave">
            {admin
              ? 'Los documentos de todos los usuarios.'
              : 'Facturas, garantías o capturas que quieras guardar con tu cuenta.'}{' '}
            Hasta 10 MB por archivo.
          </p>
        </div>
        <div>
          <input
            id={idArchivo}
            type="file"
            onChange={elegir}
            disabled={subida.isPending}
            className="sr-only"
          />
          <label
            htmlFor={idArchivo}
            className={`${estiloBotonPrimario} cursor-pointer ${subida.isPending ? 'pointer-events-none opacity-60' : ''}`}
          >
            {subida.isPending ? 'Subiendo…' : 'Subir documento'}
          </label>
        </div>
      </div>

      {aviso && <Mensaje tipo={aviso.tipo}>{aviso.texto}</Mensaje>}

      {consulta.data.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">No hay documentos.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {consulta.data.map((documento) => (
            <FilaDocumento
              key={documento.id}
              documento={documento}
              mostrarDueno={admin}
              onEliminado={(nombre) => {
                setAviso({ tipo: 'exito', texto: `Se eliminó ${nombre}.` })
                void clienteConsultas.invalidateQueries({ queryKey: CLAVE })
              }}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
