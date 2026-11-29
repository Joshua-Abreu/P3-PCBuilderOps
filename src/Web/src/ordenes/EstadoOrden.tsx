import { claseEstado, etiquetaEstado } from './estados'

// FN-05
export function EstadoOrden({ estado }: { estado: string }) {
  return (
    <span
      className={`inline-flex w-fit rounded-full border bg-superficie-2 px-2.5 py-0.5 text-xs font-semibold ${claseEstado(estado)}`}
    >
      {etiquetaEstado(estado)}
    </span>
  )
}
