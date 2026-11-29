import { describe, expect, it } from 'vitest'
import {
  cambiosDeRegistro,
  esquemaFiltrosAuditoria,
  etiquetaAccion,
  etiquetaEntidad,
  FILTROS_VACIOS,
} from './auditoria'

describe('cambiosDeRegistro', () => {
  it('compara cada campo antes y después', () => {
    expect(
      cambiosDeRegistro(
        { estado: 'Pendiente' },
        { estado: 'Aplicada', permiso: 'OperarTaller', motivo: null },
      ),
    ).toEqual([
      { campo: 'estado', etiqueta: 'Estado', antes: 'Pendiente', despues: 'Aplicada' },
      { campo: 'permiso', etiqueta: 'Permiso', antes: null, despues: 'Operar el taller' },
      { campo: 'motivo', etiqueta: 'Motivo', antes: null, despues: '—' },
    ])
  })

  it('traduce estados, roles, sí y no, tamaños y nombres de usuarios', () => {
    const nombres = new Map([['u-1', 'Ana Pérez']])
    const cambios = cambiosDeRegistro(
      { estado: 'EnArmado', rol: 'Estandar', estaActivo: true },
      {
        estado: 'EnPruebas',
        rol: 'Administrador',
        estaActivo: false,
        tamanoBytes: 2048,
        tecnicoAsignadoId: 'u-1',
        solicitanteId: 'u-2',
      },
      nombres,
    )

    expect(cambios.map((c) => [c.antes, c.despues])).toEqual([
      ['En armado', 'En pruebas'],
      ['Estándar', 'Administrador'],
      ['Sí', 'No'],
      [null, '2.0 KB'],
      [null, 'Ana Pérez'],
      [null, 'u-2'],
    ])
  })

  it('acepta valores que no son objetos', () => {
    expect(cambiosDeRegistro(null, 'texto')).toEqual([
      { campo: 'valor', etiqueta: 'valor', antes: null, despues: 'texto' },
    ])
    expect(cambiosDeRegistro({}, {})).toEqual([])
  })

  it('muestra la clave tal cual si no la conoce', () => {
    expect(cambiosDeRegistro({}, { nuevoCampo: { a: 1 } })[0]).toMatchObject({
      etiqueta: 'nuevoCampo',
      despues: '{"a":1}',
    })
  })
})

describe('etiquetas', () => {
  it('describe las acciones y entidades conocidas y deja las demás como vienen', () => {
    expect(etiquetaAccion('OrdenEntregada')).toBe('Entregó una orden')
    expect(etiquetaAccion('Otra')).toBe('Otra')
    expect(etiquetaEntidad('OrdenEnsamble')).toBe('Órdenes de ensamble')
    expect(etiquetaEntidad('Otra')).toBe('Otra')
  })
})

describe('esquemaFiltrosAuditoria', () => {
  const con = (cambios: Partial<typeof FILTROS_VACIOS>) =>
    esquemaFiltrosAuditoria.safeParse({ ...FILTROS_VACIOS, ...cambios })

  it('acepta sin fechas o con las dos', () => {
    expect(con({}).success).toBe(true)
    expect(con({ desde: '2026-11-01', hasta: '2026-11-01' }).success).toBe(true)
  })

  it('pide las dos fechas juntas', () => {
    expect(con({ desde: '2026-11-01' }).error?.issues[0]).toMatchObject({
      path: ['hasta'],
      message: 'Indica también hasta.',
    })
    expect(con({ hasta: '2026-11-01' }).error?.issues[0]).toMatchObject({
      path: ['desde'],
      message: 'Indica también desde.',
    })
  })

  it('rechaza un desde posterior a hasta', () => {
    expect(con({ desde: '2026-11-02', hasta: '2026-11-01' }).error?.issues[0].message).toBe(
      'La fecha hasta no puede ser anterior a desde.',
    )
  })
})
