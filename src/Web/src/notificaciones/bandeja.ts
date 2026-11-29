import { useQuery } from '@tanstack/react-query'
import { listarNotificaciones } from '../api/notificaciones'

export const CLAVE_NOTIFICACIONES = ['notificaciones']

export const claveBandeja = (soloNoLeidas: boolean) => [
  ...CLAVE_NOTIFICACIONES,
  soloNoLeidas ? 'sin-leer' : 'todas',
]

// RF-NOT-04
export const useBandeja = (soloNoLeidas: boolean, refrescarCadaMs?: number) =>
  useQuery({
    queryKey: claveBandeja(soloNoLeidas),
    queryFn: () => listarNotificaciones(soloNoLeidas),
    refetchInterval: refrescarCadaMs,
  })

export const textoNoLeidas = (cantidad: number) =>
  cantidad === 0 ? 'Todo leído' : cantidad === 1 ? '1 sin leer' : `${cantidad} sin leer`
