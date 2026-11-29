import { describe, expect, it } from 'vitest'
import type { UsuarioAdmin } from '../api/administracion'
import {
  accionesDeUsuario,
  esquemaMotivo,
  esquemaNuevoUsuario,
  etiquetaRol,
  MOTIVO_MAXIMO,
  NUEVO_USUARIO_VACIO,
  paginasTotales,
} from './administracion'

const usuario = (datos: Partial<UsuarioAdmin> = {}): UsuarioAdmin => ({
  id: 'u1',
  nombre: 'Ana Gómez',
  correo: 'ana@prueba.com',
  rol: 'Estandar',
  estaActivo: true,
  fechaCreacionUtc: '2026-11-28T10:00:00Z',
  debeCambiarPassword: false,
  ...datos,
})

const camposConError = (resultado: {
  success: boolean
  error?: { issues: { path: PropertyKey[] }[] }
}) => (resultado.success ? [] : resultado.error!.issues.map((i) => String(i.path[0])).sort())

// RF-GP-04
describe('esquemaMotivo', () => {
  it('exige un motivo con texto y de hasta 500 caracteres', () => {
    expect(esquemaMotivo.safeParse({ motivo: 'Falta la inducción del taller.' }).success).toBe(true)
    expect(esquemaMotivo.safeParse({ motivo: 'x'.repeat(MOTIVO_MAXIMO) }).success).toBe(true)
    expect(esquemaMotivo.safeParse({ motivo: '   ' }).success).toBe(false)
    expect(esquemaMotivo.safeParse({ motivo: 'x'.repeat(MOTIVO_MAXIMO + 1) }).success).toBe(false)
  })
})

// RF-CA-01, RF-CA-14
describe('esquemaNuevoUsuario', () => {
  it('acepta un usuario completo con la política de contraseña del registro', () => {
    const datos = {
      ...NUEVO_USUARIO_VACIO,
      nombre: 'Luis Peña',
      correo: 'luis@prueba.com',
      password: 'Clave12345',
    }
    expect(esquemaNuevoUsuario.safeParse(datos).success).toBe(true)
  })

  it('rechaza nombre, correo y contraseña inválidos', () => {
    const resultado = esquemaNuevoUsuario.safeParse({
      ...NUEVO_USUARIO_VACIO,
      nombre: 'L',
      correo: 'sin-arroba',
      password: 'solotexto',
    })
    expect(camposConError(resultado)).toEqual(['correo', 'nombre', 'password'])
  })
})

// RF-CA-08, RF-CA-20
describe('accionesDeUsuario', () => {
  it('propone el rol contrario y permite desactivar a otro usuario', () => {
    expect(accionesDeUsuario(usuario(), 'admin')).toEqual({
      rolDestino: 'Administrador',
      puedeCambiarRol: true,
      puedeCambiarEstado: true,
      esUnoMismo: false,
    })
    expect(accionesDeUsuario(usuario({ rol: 'Administrador' }), 'admin').rolDestino).toBe(
      'Estandar',
    )
  })

  it('no ofrece desactivarse ni cambiarse el rol a uno mismo', () => {
    expect(
      accionesDeUsuario(usuario({ id: 'admin', rol: 'Administrador' }), 'admin'),
    ).toMatchObject({
      puedeCambiarRol: false,
      puedeCambiarEstado: false,
      esUnoMismo: true,
    })
  })
})

describe('apoyo de la lista de usuarios', () => {
  it('muestra el rol con tilde y calcula las páginas, al menos una', () => {
    expect(etiquetaRol('Estandar')).toBe('Estándar')
    expect(etiquetaRol('Administrador')).toBe('Administrador')
    expect(paginasTotales(0, 10)).toBe(1)
    expect(paginasTotales(10, 10)).toBe(1)
    expect(paginasTotales(11, 10)).toBe(2)
  })
})
