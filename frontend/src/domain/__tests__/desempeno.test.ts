/**
 * Pruebas del motor de desempeno del equipo: calificacion ponderada,
 * puntualidad con aplazamientos, ranking compuesto y Pareto.
 */

import { describe, expect, it } from 'vitest'
import {
  desempenoPorActividad,
  desempenoPorPersona,
  desempenoProyecto,
  impactoPorPersona,
  paretoConteos,
  puntajeCalificacion,
} from '../desempeno'
import { resumirProyecto } from '../reglas'
import type { Calificacion, ReporteSeguimiento } from '../types'
import { actividad, datos, miembro, PARAMETROS } from './ayuda'

const META = { creadoEn: '', creadoPor: '', actualizadoEn: '', actualizadoPor: '' }

function reporte(over: Partial<ReporteSeguimiento>): ReporteSeguimiento {
  return {
    id: `r${Math.random().toString(36).slice(2, 8)}`,
    ...META,
    proyectoId: 'p1',
    actividadId: '',
    actividadNombre: '',
    miembroId: '',
    miembroNombre: '',
    tipo: 'Avance',
    fecha: '2026-03-01T10:00:00.000Z',
    avanceAnterior: 0,
    avanceNuevo: 0,
    nota: '',
    ...over,
  }
}

describe('puntajeCalificacion', () => {
  it('pondera 25/25/20/15/15 como el instrumento institucional', () => {
    expect(
      puntajeCalificacion({ cumplimiento: 100, calidad: 100, puntualidad: 0, colaboracion: 0, iniciativa: 0 }),
    ).toBe(50)
    expect(
      puntajeCalificacion({ cumplimiento: 80, calidad: 80, puntualidad: 80, colaboracion: 80, iniciativa: 80 }),
    ).toBe(80)
  })
})

describe('desempeno por persona', () => {
  const lider = miembro({ id: 'mL', nombre: 'Lider', rolProyecto: 'Lider de proyecto' })
  const ana = miembro({ id: 'mA', nombre: 'Ana' })
  const beto = miembro({ id: 'mB', nombre: 'Beto' })

  const a1 = actividad({ id: 'x1', responsableId: 'mA', fechaInicio: '2026-02-02', fechaFin: '2026-02-27', avance: 100 })
  const a2 = actividad({ id: 'x2', responsableId: 'mB', fechaInicio: '2026-02-02', fechaFin: '2026-03-20', avance: 100 })
  const a3 = actividad({ id: 'x3', responsableId: 'mB', fechaInicio: '2026-03-02', fechaFin: '2026-04-30', avance: 10 })

  const seguimiento = [
    reporte({ actividadId: 'x1', miembroId: 'mA', tipo: 'Completada', fecha: '2026-02-25T10:00:00.000Z' }),
    // Beto aplazo x2 del 27-feb al 20-mar y cerro el 18-mar: NO es puntual,
    // porque se compara contra la fecha comprometida original.
    reporte({
      actividadId: 'x2',
      miembroId: 'mB',
      tipo: 'Aplazada',
      fecha: '2026-02-20T10:00:00.000Z',
      fechaFinAnterior: '2026-02-27',
      fechaFinNueva: '2026-03-20',
    }),
    reporte({ actividadId: 'x2', miembroId: 'mB', tipo: 'Completada', fecha: '2026-03-18T10:00:00.000Z' }),
    reporte({ actividadId: 'x3', miembroId: 'mB', tipo: 'Reformulada', fecha: '2026-03-10T10:00:00.000Z' }),
  ]
  const calificaciones: Calificacion[] = [
    {
      id: 'c1',
      ...META,
      proyectoId: 'p1',
      miembroId: 'mA',
      miembroNombre: 'Ana',
      actividadId: null,
      evaluadorId: 'mL',
      evaluadorNombre: 'Lider',
      fecha: '2026-03-01',
      puntajes: { cumplimiento: 90, calidad: 90, puntualidad: 90, colaboracion: 90, iniciativa: 90 },
      puntaje: 90,
      comentario: '',
      autoCalculada: false,
    },
  ]
  const d = datos({ equipo: [lider, ana, beto], actividades: [a1, a2, a3], seguimiento, calificaciones })
  const r = resumirProyecto(d, PARAMETROS)
  const personas = desempenoPorPersona(d, r)

  it('cuenta aplazamientos, reformulaciones y cierres a tiempo', () => {
    const b = personas.find((p) => p.miembro.id === 'mB')!
    expect(b.aplazamientos).toBe(1)
    expect(b.reformulaciones).toBe(1)
    expect(b.completadas).toBe(1)
    expect(b.completadasATiempo).toBe(0)
    const a = personas.find((p) => p.miembro.id === 'mA')!
    expect(a.completadasATiempo).toBe(1)
  })

  it('descuenta del compuesto las no conformidades abiertas (1 aplazamiento + 1 reformulacion)', () => {
    const b = personas.find((p) => p.miembro.id === 'mB')!
    expect(b.noConformidades).toBe(2)
    expect(b.penalizacionNC).toBe(8)
  })

  it('combina 60 % ejecucion + 40 % calificacion del lider', () => {
    const a = personas.find((p) => p.miembro.id === 'mA')!
    expect(a.calificacionLider).toBe(90)
    expect(a.compuesto).toBe(Math.round(a.indiceEjecucion * 0.6 + 90 * 0.4))
  })

  it('ordena el ranking de mayor a menor e identifica al lider', () => {
    expect(personas[0].compuesto).toBeGreaterThanOrEqual(personas[personas.length - 1].compuesto)
    const g = desempenoProyecto(d, personas)
    expect(g.lider?.miembro.id).toBe('mL')
    expect(g.aplazamientos).toBe(1)
    expect(g.reformulaciones).toBe(1)
  })

  it('suma los dias aplazados por actividad', () => {
    const acts = desempenoPorActividad(d, r)
    expect(acts.find((x) => x.actividad.id === 'x2')!.diasAplazados).toBe(21)
  })

  it('descompone el avance general por persona: la suma de aportes es el avance ponderado', () => {
    const imp = impactoPorPersona(d, r)
    const suma = imp.reduce((s, i) => s + i.aporte, 0)
    expect(Math.abs(suma - r.avancePonderado)).toBeLessThan(0.3)
    const pesos = imp.reduce((s, i) => s + i.pesoPlan, 0)
    expect(Math.round(pesos)).toBe(100)
    const lid = imp.find((i) => i.miembroId === 'mL')!
    expect(lid.pesoPlan).toBe(0)
    const b = imp.find((i) => i.miembroId === 'mB')!
    expect(b.pendiente).toBeGreaterThan(0)
  })
})

describe('paretoConteos', () => {
  it('ordena, acumula y marca el nucleo que llega al 80 %', () => {
    const l = paretoConteos([
      { clave: 'b', valor: 2 },
      { clave: 'a', valor: 6 },
      { clave: 'c', valor: 2 },
      { clave: 'z', valor: 0 },
    ])
    expect(l.map((x) => x.clave)).toEqual(['a', 'b', 'c'])
    expect(l[l.length - 1].acumulada).toBe(100)
    expect(l.filter((x) => x.enElNucleo).map((x) => x.clave)).toEqual(['a', 'b'])
  })
})
