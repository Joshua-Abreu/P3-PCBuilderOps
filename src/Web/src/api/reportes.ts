import { pedir } from './cliente'

export interface Rango {
  desde: string
  hasta: string
}

export interface FilaSolicitudes {
  periodo: string
  estado: string
  cantidad: number
}

export interface ReporteSolicitudes extends Rango {
  total: number
  filas: FilaSolicitudes[]
}

export interface FilaFabricante {
  fabricante: string
  unidades: number
  valorUsd: number
  ordenes: number
}

export interface ReporteFabricantes extends Rango {
  totalUnidades: number
  totalValorUsd: number
  filas: FilaFabricante[]
}

export interface FilaTecnico {
  tecnicoId: string
  tecnico: string
  ordenes: number
  promedioMinutos: number
  minimoMinutos: number
  maximoMinutos: number
}

export interface ReporteTiempoEnsamble extends Rango {
  totalOrdenes: number
  promedioGeneralMinutos: number | null
  filas: FilaTecnico[]
}

const conRango = (ruta: string, { desde, hasta }: Rango) =>
  `${ruta}?${new URLSearchParams({ desde, hasta })}`

// RF-REP-01, RF-REP-04, RF-REP-05
export const reporteSolicitudes = (rango: Rango) =>
  pedir<ReporteSolicitudes>(conRango('/reportes/solicitudes', rango))

// RF-REP-02, RF-NEG-08
export const reporteFabricantes = (rango: Rango) =>
  pedir<ReporteFabricantes>(conRango('/reportes/fabricantes', rango))

// RF-REP-02, CA-HIS-14 a CA-HIS-16
export const reporteTiempoEnsamble = (rango: Rango) =>
  pedir<ReporteTiempoEnsamble>(conRango('/reportes/tiempo-ensamble', rango))
