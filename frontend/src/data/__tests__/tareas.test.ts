/**
 * Tareas de una actividad: su promedio es el avance que reporta la persona.
 */

import { describe, expect, it } from 'vitest'
import { avanceDesdeTareas, normalizarTareas, validarReporte } from '../seguimiento'
import type { Actividad } from '@/domain/types'

const act = { id: 'a1', avance: 20, fechaFin: '2026-06-30', nombre: 'Actividad' } as Actividad

describe('tareas de la actividad', () => {
  it('el avance es el promedio de las tareas con descripcion', () => {
    expect(
      avanceDesdeTareas([
        { id: '1', descripcion: 'A', avance: 100 },
        { id: '2', descripcion: 'B', avance: 50 },
        { id: '3', descripcion: '  ', avance: 0 },
      ]),
    ).toBe(75)
    expect(avanceDesdeTareas([])).toBe(0)
  })

  it('al completar, todas las tareas quedan al 100 % y se descartan las vacias', () => {
    const t = normalizarTareas(
      [
        { id: '1', descripcion: ' A ', avance: 30 },
        { id: '2', descripcion: '', avance: 10 },
      ],
      true,
    )
    expect(t).toEqual([{ id: '1', descripcion: 'A', avance: 100, fechaInicio: null, fechaFin: null }])
  })

  it('exige al menos una tarea descrita; el comentario sigue siendo opcional', () => {
    const vacio = validarReporte(act, { tipo: 'Avance', avance: 0, nota: '', tareas: [{ id: '1', descripcion: '', avance: 0 }] })
    expect(vacio.tareas).toBeDefined()
    const ok = validarReporte(act, { tipo: 'Avance', avance: 40, nota: '', tareas: [{ id: '1', descripcion: 'A', avance: 40, fechaFin: '2026-06-15' }] })
    expect(ok).toEqual({})
  })
})

describe('fechas de las tareas', () => {
  const a = { id: 'a1', avance: 0, fechaInicio: '2026-03-01', fechaFin: '2026-03-31', nombre: 'X' } as Actividad
  const t = (fechaInicio: string | null, fechaFin: string | null) => ({ id: '1', descripcion: 'T', avance: 10, fechaInicio, fechaFin })

  it('acepta tareas dentro de la ventana de la actividad', () => {
    expect(validarReporte(a, { tipo: 'Avance', avance: 10, nota: '', tareas: [t('2026-03-02', '2026-03-10')] })).toEqual({})
  })

  it('rechaza fechas fuera de la actividad, invertidas o sin fin', () => {
    const v = (x: ReturnType<typeof t>) => validarReporte(a, { tipo: 'Avance', avance: 10, nota: '', tareas: [x] }).tareas
    expect(v(t('2026-02-20', '2026-03-10'))).toMatch(/antes que la actividad/)
    expect(v(t('2026-03-05', '2026-04-10'))).toMatch(/despues que la actividad/)
    expect(v(t('2026-03-20', '2026-03-10'))).toMatch(/posterior/)
    expect(v(t('2026-03-05', null))).toMatch(/fecha de finalizacion/)
  })
})
