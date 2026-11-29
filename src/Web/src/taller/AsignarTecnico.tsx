import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { mensajeDeError } from '../api/errores'
import type { OrdenDetalle } from '../api/ordenes'
import { iniciarArmado, type Tecnico } from '../api/taller'
import { Boton } from '../componentes/Formulario'
import { Mensaje } from '../componentes/Mensaje'

// FN-02
export function AsignarTecnico({
  ordenId,
  tecnicos,
  onAsignada,
}: {
  ordenId: string
  tecnicos: Tecnico[]
  onAsignada: (orden: OrdenDetalle) => void
}) {
  const id = useId()
  const [tecnicoId, setTecnicoId] = useState('')
  const asignacion = useMutation({
    mutationFn: () => iniciarArmado(ordenId, tecnicoId),
    onSuccess: onAsignada,
  })

  if (tecnicos.length === 0)
    return (
      <Mensaje>
        Todavía no hay técnicos. Un usuario se vuelve técnico cuando un Administrador aprueba su
        solicitud del permiso OperarTaller.
      </Mensaje>
    )

  const enviar = (evento: FormEvent) => {
    evento.preventDefault()
    asignacion.mutate()
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor={id} className="block text-sm font-medium">
            Técnico
          </label>
          <select
            id={id}
            value={tecnicoId}
            onChange={(evento) => {
              setTecnicoId(evento.target.value)
              asignacion.reset()
            }}
            className="mt-1.5 block h-11 w-full rounded-lg border border-borde-fuerte bg-fondo px-3 text-[15px] text-texto outline-none focus:border-acento focus:ring-2 focus:ring-acento/25"
          >
            <option value="">Elige un técnico</option>
            {tecnicos.map((tecnico) => (
              <option key={tecnico.usuarioId} value={tecnico.usuarioId}>
                {tecnico.nombre} · {tecnico.correo}
              </option>
            ))}
          </select>
        </div>
        <Boton type="submit" disabled={tecnicoId === ''} cargando={asignacion.isPending}>
          Iniciar armado
        </Boton>
      </div>
      <p className="text-xs text-texto-suave">
        Al iniciar el armado se reservan las piezas; si falta alguna, el taller lo informa.
      </p>
      {asignacion.isError && <Mensaje tipo="error">{mensajeDeError(asignacion.error)}</Mensaje>}
    </form>
  )
}
