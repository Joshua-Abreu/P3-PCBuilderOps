import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  cambiarEstadoUsuario,
  cambiarRol,
  forzarRestablecimiento,
  listarUsuarios,
  type FiltrosUsuarios,
  type UsuarioAdmin,
} from '../api/administracion'
import { mensajeDeError } from '../api/errores'
import { accionesDeUsuario, etiquetaRol, paginasTotales } from '../administracion/administracion'
import { FormularioUsuario } from '../administracion/FormularioUsuario'
import { formatearFecha } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { useSesion } from '../sesion/contexto'

const TAMANO_PAGINA = 10

const estiloCampo =
  'h-11 rounded-lg border border-borde-fuerte bg-fondo px-3 text-[15px] font-normal text-texto outline-none focus:border-acento focus:ring-2 focus:ring-acento/25'

const estiloEtiqueta = 'flex flex-col gap-1.5 text-sm font-medium text-texto-suave'

function Etiqueta({ texto, clase }: { texto: string; clase: string }) {
  return (
    <span
      className={`rounded-full border bg-superficie-2 px-2.5 py-0.5 text-xs font-semibold ${clase}`}
    >
      {texto}
    </span>
  )
}

function FilaUsuario({
  usuario,
  miId,
  onCambio,
}: {
  usuario: UsuarioAdmin
  miId: string
  onCambio: (texto: string) => void
}) {
  const acciones = accionesDeUsuario(usuario, miId)
  const [confirmarRestablecer, setConfirmarRestablecer] = useState(false)

  const rol = useMutation({
    mutationFn: () => cambiarRol(usuario.id, acciones.rolDestino),
    onSuccess: () =>
      onCambio(
        `La cuenta de ${usuario.nombre} ahora tiene el rol ${etiquetaRol(acciones.rolDestino)}.`,
      ),
  })
  const estado = useMutation({
    mutationFn: () => cambiarEstadoUsuario(usuario.id, !usuario.estaActivo),
    onSuccess: () =>
      onCambio(
        usuario.estaActivo
          ? `Se desactivó la cuenta de ${usuario.nombre} y se cerraron sus sesiones.`
          : `La cuenta de ${usuario.nombre} vuelve a estar activa.`,
      ),
  })
  const restablecer = useMutation({
    mutationFn: () => forzarRestablecimiento(usuario.id),
    onSuccess: () => {
      setConfirmarRestablecer(false)
      onCambio(
        `Se restableció la contraseña de ${usuario.nombre}: se cerraron sus sesiones y le llegará un correo para definir otra.`,
      )
    },
  })
  const error = rol.error ?? estado.error ?? restablecer.error

  return (
    <li className="space-y-3 rounded-xl border border-borde bg-superficie p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            {usuario.nombre}
            {acciones.esUnoMismo && <span className="ml-2 text-sm text-acento-texto">(tú)</span>}
          </p>
          <p className="text-sm break-all text-texto-suave">{usuario.correo}</p>
          <p className="mt-0.5 text-xs text-texto-suave">
            Alta el {formatearFecha(usuario.fechaCreacionUtc)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Etiqueta
            texto={etiquetaRol(usuario.rol)}
            clase={
              usuario.rol === 'Administrador'
                ? 'border-acento/50 text-acento-texto'
                : 'border-borde-fuerte text-texto-claro'
            }
          />
          <Etiqueta
            texto={usuario.estaActivo ? 'Activo' : 'Inactivo'}
            clase={usuario.estaActivo ? 'border-exito/50 text-exito' : 'border-error/50 text-error'}
          />
          {usuario.debeCambiarPassword && (
            <Etiqueta texto="Debe cambiar la contraseña" clase="border-aviso/50 text-aviso" />
          )}
        </div>
      </div>

      {acciones.esUnoMismo ? (
        <p className="text-sm text-texto-suave">
          Tu propia cuenta no se cambia desde aquí; usa «Mi cuenta» para tu contraseña.
        </p>
      ) : confirmarRestablecer ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-texto-claro">
            ¿Restablecer la contraseña? Se cerrarán sus sesiones.
          </span>
          <Boton
            variante="secundario"
            cargando={restablecer.isPending}
            onClick={() => restablecer.mutate()}
          >
            Sí, restablecer
          </Boton>
          <Boton variante="secundario" onClick={() => setConfirmarRestablecer(false)}>
            Cancelar
          </Boton>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {acciones.puedeCambiarRol && (
            <Boton variante="secundario" cargando={rol.isPending} onClick={() => rol.mutate()}>
              {acciones.rolDestino === 'Administrador' ? 'Hacer Administrador' : 'Hacer Estándar'}
            </Boton>
          )}
          {acciones.puedeCambiarEstado && (
            <Boton
              variante="secundario"
              cargando={estado.isPending}
              onClick={() => estado.mutate()}
            >
              {usuario.estaActivo ? 'Desactivar' : 'Activar'}
            </Boton>
          )}
          <Boton variante="secundario" onClick={() => setConfirmarRestablecer(true)}>
            Restablecer contraseña
          </Boton>
        </div>
      )}
      {error && <Mensaje tipo="error">{mensajeDeError(error)}</Mensaje>}
    </li>
  )
}

// RF-CA-01, RF-CA-08, RF-CA-13, RF-CA-20, RD-06
export function Usuarios() {
  const { usuario: yo } = useSesion()
  const clienteConsultas = useQueryClient()
  const [filtros, setFiltros] = useState<FiltrosUsuarios>({
    pagina: 1,
    tamanoPagina: TAMANO_PAGINA,
    rol: '',
    activo: '',
  })
  const [creando, setCreando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const consulta = useQuery({
    queryKey: ['usuarios', 'lista', filtros],
    queryFn: () => listarUsuarios(filtros),
    placeholderData: keepPreviousData,
  })

  const cambio = (texto: string) => {
    setAviso(texto)
    void clienteConsultas.invalidateQueries({ queryKey: ['usuarios'] })
    void clienteConsultas.invalidateQueries({ queryKey: ['taller', 'tecnicos'] })
  }

  const filtrar = (cambios: Partial<FiltrosUsuarios>) =>
    setFiltros((actuales) => ({ ...actuales, ...cambios, pagina: cambios.pagina ?? 1 }))

  if (!yo) return null

  if (consulta.isPending) return <Cargando texto="Cargando los usuarios…" />

  if (consulta.isError)
    return (
      <div className="max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Usuarios</h1>
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  const { total, pagina, usuarios } = consulta.data
  const paginas = paginasTotales(total, TAMANO_PAGINA)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Usuarios</h1>
          <p className="mt-1.5 text-[15px] text-texto-suave">
            {total === 1 ? '1 usuario' : `${total} usuarios`}, ordenados por correo.
          </p>
        </div>
        {!creando && (
          <Boton
            onClick={() => {
              setCreando(true)
              setAviso(null)
            }}
          >
            Nuevo usuario
          </Boton>
        )}
      </div>

      {aviso && <Mensaje tipo="exito">{aviso}</Mensaje>}

      {creando && (
        <FormularioUsuario
          onCerrar={() => setCreando(false)}
          onCreado={(nuevo, activado) => {
            setCreando(false)
            cambio(
              activado
                ? `Se creó la cuenta de ${nuevo.nombre} y ya puede iniciar sesión.`
                : `Se creó la cuenta de ${nuevo.nombre}; le llegará un correo para activarla.`,
            )
          }}
        />
      )}

      <div className="grid gap-3 rounded-xl border border-borde bg-superficie p-5 sm:grid-cols-2">
        <label className={estiloEtiqueta}>
          Rol
          <select
            value={filtros.rol}
            onChange={(evento) => filtrar({ rol: evento.target.value as FiltrosUsuarios['rol'] })}
            className={estiloCampo}
          >
            <option value="">Todos</option>
            <option value="Estandar">Estándar</option>
            <option value="Administrador">Administrador</option>
          </select>
        </label>
        <label className={estiloEtiqueta}>
          Estado
          <select
            value={filtros.activo}
            onChange={(evento) =>
              filtrar({ activo: evento.target.value as FiltrosUsuarios['activo'] })
            }
            className={estiloCampo}
          >
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
        </label>
      </div>

      {usuarios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">Ningún usuario coincide con los filtros.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {usuarios.map((usuario) => (
            <FilaUsuario key={usuario.id} usuario={usuario} miId={yo.id} onCambio={cambio} />
          ))}
        </ul>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
          <Boton
            variante="secundario"
            disabled={pagina <= 1 || consulta.isFetching}
            onClick={() => filtrar({ pagina: pagina - 1 })}
          >
            Anterior
          </Boton>
          <span className="text-sm text-texto-suave">
            Página {pagina} de {paginas}
          </span>
          <Boton
            variante="secundario"
            disabled={pagina >= paginas || consulta.isFetching}
            onClick={() => filtrar({ pagina: pagina + 1 })}
          >
            Siguiente
          </Boton>
        </nav>
      )}
    </div>
  )
}
