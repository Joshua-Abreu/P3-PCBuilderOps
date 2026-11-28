import { describe, expect, it } from 'vitest'
import { problemaDeDocumento, TAMANO_MAXIMO_DOCUMENTO } from './documentos'

const archivo = (tamano: number) => new File([new Uint8Array(tamano)], 'factura.pdf')

// RD-07
describe('problemaDeDocumento', () => {
  it('acepta hasta 10 MB y rechaza un archivo vacío o más grande', () => {
    expect(problemaDeDocumento(archivo(1))).toBeNull()
    expect(problemaDeDocumento(archivo(TAMANO_MAXIMO_DOCUMENTO))).toBeNull()
    expect(problemaDeDocumento(archivo(0))).toBe('El archivo está vacío.')
    expect(problemaDeDocumento(archivo(TAMANO_MAXIMO_DOCUMENTO + 1))).toBe(
      'El archivo supera el máximo de 10 MB.',
    )
  })
})
