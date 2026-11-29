import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { listarUsuarios } from '../api/administracion'
import { consultarAuditoria, type FiltrosAuditoria, type RegistroAuditoria } from '../api/auditoria'
import { mensajeDeError } from '../api/errores'
import { paginasTotales } from '../administracion/administracion'
import {
  cambiosDeRegistro,
  ENTIDADES,
  esquemaFiltrosAuditoria,
  etiquetaAccion,
  etiquetaEntidad,
  FILTROS_VACIOS,
  type Nombres,
  type ValoresFiltrosAuditoria,
} from '../auditoria/auditoria'
import { formatearFecha } from '../catalogo/formato'
import { Cargando } from '../componentes/Cargando'
import { Boton, Campo } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'

const TAMANO_PAGINA = 20
const USUARIOS_EN_FILTRO = 100

const estiloCampo =
  'mt-1.5 block h-11 w-full rounded-lg border border-borde-fuerte bg-fondo px-3 text-[15px] text-texto outline-none focus:border-acento focus:ring-2 focus:ring-acento/25'

function Objeto({ registro, nombres }: { registro: RegistroAuditoria; nombres: Nombres }) {
  if (registro.entidad === 'OrdenEnsamble')
    return (
      <Link
        to={`/taller/${registro.entidadId}`}
        className="font-mono break-all text-acento-texto hover:underline"
      >
        {registro.entidadId}
      </Link>
    )

  const nombre = registro.entidad === 'Usuario' ? nombres.get(registro.entidadId) : undefined
  return nombre ? (
    <span>
      {nombre} <span className="font-mono break-all text-texto-suave">({registro.entidadId})</span>
    </span>
  ) : (
    <span className="font-mono break-all">{registro.entidadId}</span>
  )
}

function TarjetaRegistro({
  registro,
  nombres,
  onFiltrarUsuario,
}: {
  registro: RegistroAuditoria
  nombres: Nombres
  onFiltrarUsuario: (id: string) => void
}) {
  const cambios = cambiosDeRegistro(registro.valorAnterior, registro.valorNuevo, nombres)

  return (
    <li className="space-y-3 rounded-xl border border-borde bg-superficie p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="font-semibold">{etiquetaAccion(registro.accion)}</p>
          <p className="text-sm text-texto-suave">
            Por{' '}
            <button
              type="button"
              onClick={() => onFiltrarUsuario(registro.usuarioId)}
              title={`Ver solo lo que hizo ${registro.usuarioNombre}`}
              aria-label={`Ver solo lo que hizo ${registro.usuarioNombre}`}
              className="font-medium text-acento-texto hover:underline"
            >
              {registro.usuarioNombre || registro.usuarioId}
            </button>
          </p>
        </div>
        <p className="text-sm text-texto-suave">{formatearFecha(registro.fechaUtc)}</p>
      </div>

      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-texto-suave">Entidad</dt>
        <dd>{etiquetaEntidad(registro.entidad)}</dd>
        <dt className="text-texto-suave">Registro</dt>
        <dd className="min-w-0">
          <Objeto registro={registro} nombres={nombres} />
        </dd>
        <dt className="text-texto-suave">Acción</dt>
        <dd className="font-mono text-texto-suave">{registro.accion}</dd>
      </dl>

      {cambios.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-borde text-texto-suave">
              <tr>
                <th scope="col" className="py-2 pr-3 text-left font-medium">
                  Campo
                </th>
                <th scope="col" className="px-3 py-2 text-left font-medium">
                  Antes
                </th>
                <th scope="col" className="py-2 pl-3 text-left font-medium">
                  Después
                </th>
              </tr>
            </thead>
            <tbody>
              {cambios.map((cambio) => (
                <tr key={cambio.campo} className="border-b border-borde/60 last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {cambio.etiqueta}
                  </th>
                  <td className="px-3 py-2 break-words text-texto-suave">{cambio.antes ?? '—'}</td>
                  <td
                    className={`py-2 pl-3 break-words ${
                      cambio.antes !== cambio.despues ? 'text-texto' : 'text-texto-suave'
                    }`}
                  >
                    {cambio.despues ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  )
}

function FormularioFiltros({
  filtros,
  usuarios,
  onAplicar,
}: {
  filtros: ValoresFiltrosAuditoria
  usuarios: { id: string; nombre: string; correo: string }[]
  onAplicar: (filtros: ValoresFiltrosAuditoria) => void
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresFiltrosAuditoria>({
    resolver: zodResolver(esquemaFiltrosAuditoria),
    values: filtros,
  })

  const elegido = usuarios.some((u) => u.id === filtros.usuarioId)

  return (
    <form
      onSubmit={handleSubmit(onAplicar)}
      noValidate
      className="space-y-4 rounded-xl border border-borde bg-superficie p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block text-sm font-medium">
          Usuario
          <select className={estiloCampo} {...register('usuarioId')}>
            <option value="">Todos</option>
            {filtros.usuarioId && !elegido && (
              <option value={filtros.usuarioId}>{filtros.usuarioId}</option>
            )}
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre} ({u.correo})
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Entidad
          <select className={estiloCampo} {...register('entidad')}>
            <option value="">Todas</option>
            {ENTIDADES.map((e) => (
              <option key={e.valor} value={e.valor}>
                {e.texto}
              </option>
            ))}
          </select>
        </label>
        <Campo etiqueta="Desde" type="date" error={errors.desde?.message} {...register('desde')} />
        <Campo etiqueta="Hasta" type="date" error={errors.hasta?.message} {...register('hasta')} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Boton type="submit">Filtrar</Boton>
        <Boton type="button" variante="secundario" onClick={() => onAplicar(FILTROS_VACIOS)}>
          Quitar filtros
        </Boton>
      </div>
    </form>
  )
}

// RF-AUD-06, RF-AUD-07, RD-06
export function Auditoria() {
  const [filtros, setFiltros] = useState<FiltrosAuditoria>({
    ...FILTROS_VACIOS,
    pagina: 1,
    tamanoPagina: TAMANO_PAGINA,
  })
  const consulta = useQuery({
    queryKey: ['auditoria', filtros],
    queryFn: () => consultarAuditoria(filtros),
    placeholderData: keepPreviousData,
  })
  const usuarios = useQuery({
    queryKey: ['usuarios', 'lista', { pagina: 1, tamanoPagina: USUARIOS_EN_FILTRO }],
    queryFn: () =>
      listarUsuarios({ pagina: 1, tamanoPagina: USUARIOS_EN_FILTRO, rol: '', activo: '' }),
    staleTime: 5 * 60 * 1000,
  })

  const listaUsuarios = useMemo(() => usuarios.data?.usuarios ?? [], [usuarios.data])
  const nombres = useMemo<Nombres>(() => {
    const mapa = new Map(listaUsuarios.map((u) => [u.id, u.nombre]))
    for (const r of consulta.data?.registros ?? []) mapa.set(r.usuarioId, r.usuarioNombre)
    return mapa
  }, [listaUsuarios, consulta.data])

  const aplicar = (cambios: Partial<FiltrosAuditoria>) =>
    setFiltros((actuales) => ({ ...actuales, ...cambios, pagina: cambios.pagina ?? 1 }))

  const encabezado = (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Auditoría</h1>
      <p className="mt-1.5 text-[15px] text-texto-suave">
        Quién cambió qué y cuándo, del cambio más reciente al más antiguo. El historial no se puede
        editar ni borrar.
      </p>
    </div>
  )

  if (consulta.isPending)
    return (
      <div className="space-y-6">
        {encabezado}
        <Cargando texto="Cargando el historial…" />
      </div>
    )

  if (consulta.isError && !consulta.data)
    return (
      <div className="max-w-xl space-y-4">
        {encabezado}
        <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>
        <Boton variante="secundario" onClick={() => consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )

  const { total, pagina, registros } = consulta.data
  const paginas = paginasTotales(total, TAMANO_PAGINA)

  return (
    <div className="space-y-6">
      {encabezado}

      <FormularioFiltros
        filtros={{
          usuarioId: filtros.usuarioId,
          entidad: filtros.entidad,
          desde: filtros.desde,
          hasta: filtros.hasta,
        }}
        usuarios={listaUsuarios}
        onAplicar={aplicar}
      />

      {consulta.isError && <Mensaje tipo="error">{mensajeDeError(consulta.error)}</Mensaje>}

      <p className="text-sm text-texto-suave">
        {total === 1 ? '1 registro' : `${total} registros`}
        {consulta.isFetching && ' · actualizando…'}
      </p>

      {registros.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borde-fuerte bg-superficie p-10 text-center">
          <p className="font-medium">Ningún registro coincide con los filtros.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {registros.map((registro) => (
            <TarjetaRegistro
              key={registro.id}
              registro={registro}
              nombres={nombres}
              onFiltrarUsuario={(usuarioId) => aplicar({ usuarioId })}
            />
          ))}
        </ul>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
          <Boton
            variante="secundario"
            disabled={pagina <= 1 || consulta.isFetching}
            onClick={() => aplicar({ pagina: pagina - 1 })}
          >
            Anterior
          </Boton>
          <span className="text-sm text-texto-suave">
            Página {pagina} de {paginas}
          </span>
          <Boton
            variante="secundario"
            disabled={pagina >= paginas || consulta.isFetching}
            onClick={() => aplicar({ pagina: pagina + 1 })}
          >
            Siguiente
          </Boton>
        </nav>
      )}
    </div>
  )
}
