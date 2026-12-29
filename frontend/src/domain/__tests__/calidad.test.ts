/**
 * No conformidades (ISO 9001:2015 §10.2 / §10.3): aplazar o reformular
 * descuenta puntos segun el tratamiento que le de el lider.
 */

import { describe, expect, it } from 'vitest'
import { generaNoConformidad, noConformidadesAbiertas, penalizacionNC, PENALIZACION_MAXIMA } from '../calidad'
import type { ReporteSeguimiento } from '../types'

const r = (tipo: ReporteSeguimiento['tipo'], estado?: 'Abierta' | 'Justificada' | 'Oportunidad de mejora') =>
  ({
    id: Math.random().toString(36),
    tipo,
    fecha: '2026-03-01T10:00:00.000Z',
    ...(estado ? { noConformidad: { clausulas: '', accionCorrectiva: 'x', penalizacion: 0, estado } } : {}),
  }) as ReporteSeguimiento

describe('no conformidades', () => {
  it('solo aplazar y reformular generan no conformidad', () => {
    expect(generaNoConformidad('Aplazada')).toBe(true)
    expect(generaNoConformidad('Reformulada')).toBe(true)
    expect(generaNoConformidad('Bloqueada')).toBe(false)
    expect(generaNoConformidad('Avance')).toBe(false)
  })

  it('abierta descuenta 4, oportunidad de mejora 2, justificada 0', () => {
    expect(penalizacionNC([r('Aplazada')])).toBe(4)
    expect(penalizacionNC([r('Aplazada', 'Oportunidad de mejora')])).toBe(2)
    expect(penalizacionNC([r('Reformulada', 'Justificada')])).toBe(0)
    expect(penalizacionNC([r('Avance'), r('Completada')])).toBe(0)
  })

  it('el descuento tiene tope y solo las abiertas generan alerta', () => {
    const muchas = Array.from({ length: 10 }, () => r('Aplazada'))
    expect(penalizacionNC(muchas)).toBe(PENALIZACION_MAXIMA)
    expect(noConformidadesAbiertas([r('Aplazada'), r('Aplazada', 'Justificada')])).toHaveLength(1)
  })
})
