import { zodResolver } from '@hookform/resolvers/zod'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { crearUsuario, type UsuarioAdmin } from '../api/administracion'
import { mensajeDeError } from '../api/errores'
import { Boton, Campo } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import {
  esquemaNuevoUsuario,
  NUEVO_USUARIO_VACIO,
  type ValoresNuevoUsuario,
} from './administracion'

// RF-CA-01, RF-CA-14
export function FormularioUsuario({
  onCreado,
  onCerrar,
}: {
  onCreado: (usuario: UsuarioAdmin, activado: boolean) => void
  onCerrar: () => void
}) {
  const idRol = useId()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ValoresNuevoUsuario>({
    resolver: zodResolver(esquemaNuevoUsuario),
    defaultValues: NUEVO_USUARIO_VACIO,
  })

  const enviar = handleSubmit(async (valores) => {
    try {
      const usuario = await crearUsuario({
        ...valores,
        nombre: valores.nombre.trim(),
        correo: valores.correo.trim(),
      })
      onCreado(usuario, valores.activarInmediatamente)
    } catch (error) {
      setError('root', { message: mensajeDeError(error) })
    }
  })

  return (
    <section
      aria-label="Nuevo usuario"
      className="space-y-4 rounded-xl border border-acento/40 bg-superficie p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-xl font-semibold">Nuevo usuario</h2>
        <Boton variante="secundario" onClick={onCerrar}>
          Cerrar
        </Boton>
      </div>
      <form onSubmit={enviar} noValidate className="space-y-4">
        {errors.root?.message && <Mensaje tipo="error">{errors.root.message}</Mensaje>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            etiqueta="Nombre"
            autoComplete="off"
            error={errors.nombre?.message}
            {...register('nombre')}
          />
          <Campo
            etiqueta="Correo"
            type="email"
            autoComplete="off"
            error={errors.correo?.message}
            {...register('correo')}
          />
          <Campo
            etiqueta="Contraseña inicial"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <div>
            <label htmlFor={idRol} className="block text-sm font-medium">
              Rol
            </label>
            <select
              id={idRol}
              className="mt-1.5 block h-11 w-full rounded-lg border border-borde-fuerte bg-fondo px-3 text-[15px] text-texto outline-none focus:border-acento focus:ring-2 focus:ring-acento/25"
              {...register('rol')}
            >
              <option value="Estandar">Estándar</option>
              <option value="Administrador">Administrador</option>
            </select>
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm text-texto-claro">
          <input
            type="checkbox"
            className="mt-0.5 size-[18px] accent-acento"
            {...register('activarInmediatamente')}
          />
          <span>Activar la cuenta ahora. Si no, el usuario recibe un correo para activarla.</span>
        </label>
        <p className="text-xs text-texto-suave">
          La contraseña necesita al menos 8 caracteres, una letra y un número. Comunícala al usuario
          por un medio seguro; puede cambiarla en «Mi cuenta».
        </p>
        <div className="flex flex-wrap gap-2">
          <Boton type="submit" cargando={isSubmitting}>
            Crear usuario
          </Boton>
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
        </div>
      </form>
    </section>
  )
}
