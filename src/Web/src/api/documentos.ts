import { pedir, pedirArchivo } from './cliente'

export interface Documento {
  id: string
  nombre: string
  tipoContenido: string
  tamanoBytes: number
  fechaSubidaUtc: string
  subidoPorId: string
  subidoPor: string
}

export const TAMANO_MAXIMO_DOCUMENTO = 10 * 1024 * 1024

// RD-07
export function problemaDeDocumento(archivo: File): string | null {
  if (archivo.size === 0) return 'El archivo está vacío.'
  if (archivo.size > TAMANO_MAXIMO_DOCUMENTO) return 'El archivo supera el máximo de 10 MB.'
  return null
}

// RF-DOC-02
export const listarDocumentos = () => pedir<Documento[]>('/documentos')

// RF-DOC-01
export function subirDocumento(archivo: File) {
  const formulario = new FormData()
  formulario.append('archivo', archivo)
  return pedir<Documento>('/documentos', { metodo: 'POST', cuerpo: formulario })
}

// RF-DOC-03
export const descargarDocumento = (id: string) => pedirArchivo(`/documentos/${id}/descarga`)

// RF-DOC-04
export const eliminarDocumento = (id: string) =>
  pedir<{ mensaje: string }>(`/documentos/${id}`, { metodo: 'DELETE' })
