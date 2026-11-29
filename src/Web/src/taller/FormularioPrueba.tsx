import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { mensajeDeError } from '../api/errores'
import type { OrdenDetalle } from '../api/ordenes'
import { registrarPrueba } from '../api/taller'
import { Boton, Campo } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'
import { aDatosPrueba, esquemaPrueba, PRUEBA_VACIA, type ValoresPrueba } from './taller'

// FN-03
export function FormularioPrueba({
  ordenId,
  onRegistrada,
}: {
  ordenId: string
  onRegistrada: (orden: OrdenDetalle) => void
}) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ValoresPrueba>({ resolver: zodResolver(esquemaPrueba), defaultValues: PRUEBA_VACIA })

  const enviar = handleSubmit(async (valores) => {
    try {
      const orden = await registrarPrueba(ordenId, aDatosPrueba(valores))
      reset(PRUEBA_VACIA)
      onRegistrada(orden)
    } catch (error) {
      setError('root', { message: mensajeDeError(error) })
    }
  })

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      {errors.root?.message && <Mensaje tipo="error">{errors.root.message}</Mensaje>}
      <Campo
        etiqueta="Software de la prueba"
        placeholder="Cinebench R23, Prime95, FurMark…"
        error={errors.tipoSoftwarePrueba?.message}
        {...register('tipoSoftwarePrueba')}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo
          etiqueta="Temperatura máxima CPU (°C)"
          inputMode="decimal"
          error={errors.temperaturaMaximaCpu?.message}
          {...register('temperaturaMaximaCpu')}
        />
        <Campo
          etiqueta="Temperatura máxima GPU (°C)"
          inputMode="decimal"
          error={errors.temperaturaMaximaGpu?.message}
          {...register('temperaturaMaximaGpu')}
        />
        <Campo
          etiqueta="Puntaje del benchmark"
          inputMode="numeric"
          error={errors.puntajeBenchmark?.message}
          {...register('puntajeBenchmark')}
        />
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Veredicto</legend>
        <div className="mt-1.5 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-[15px]">
            <input
              type="radio"
              value="aprobada"
              className="size-4 accent-acento"
              {...register('veredicto')}
            />
            Aprobada
          </label>
          <label className="flex items-center gap-2 text-[15px]">
            <input
              type="radio"
              value="reprobada"
              className="size-4 accent-acento"
              {...register('veredicto')}
            />
            Reprobada
          </label>
        </div>
        {errors.veredicto && (
          <p className="mt-1.5 text-sm text-error">{errors.veredicto.message}</p>
        )}
      </fieldset>
      <Boton type="submit" cargando={isSubmitting}>
        Registrar prueba
      </Boton>
    </form>
  )
}
