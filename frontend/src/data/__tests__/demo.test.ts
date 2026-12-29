/**
 * La demo de equipos deja exactamente dos proyectos, con lider unico, personal
 * del directorio, reportes y calificaciones coherentes.
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { crearAdaptadorMemoria } from '../localAdapter'
import { fijarAdaptador } from '../backend'
import { cargarDatosProyecto, listarPersonal, listarProyectos } from '../repo'
import { cargarDemoEquipoProyecto, cargarDemoSeguimiento } from '../demoSeguimiento'
import { sembrarDatos } from '../seed'
import { resumirProyecto } from '@/domain/reglas'
import { desempenoPorPersona, desempenoProyecto, impactoPorPersona } from '@/domain/desempeno'
import { PARAMETROS_POR_DEFECTO } from '@/domain/catalogos'

beforeEach(() => {
  fijarAdaptador(crearAdaptadorMemoria())
  const mem = new Map<string, string>()
  ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: () => null,
    length: 0,
  }
})

describe('cargarDemoSeguimiento', () => {
  it('carga 2 proyectos con equipo, lider, seguimiento y calificaciones', async () => {
    const r = await cargarDemoSeguimiento()
    expect(r.proyectos).toBe(2)
    const proyectos = await listarProyectos()
    expect(proyectos.map((p) => p.id).sort()).toEqual(['pry-demo-gpc', 'pry-referencia'])

    const personal = await listarPersonal()
    expect(personal.filter((p) => p.vinculacion === 'Planta').length).toBe(33)
    expect(personal.filter((p) => p.vinculacion === 'Contratista').length).toBeGreaterThan(0)

    for (const p of proyectos) {
      const d = (await cargarDatosProyecto(p.id))!
      const lideres = d.equipo.filter((m) => m.rolProyecto === 'Lider de proyecto')
      expect(lideres).toHaveLength(1)
      expect(d.proyecto.liderNombre).toBe(lideres[0].nombre)
      expect((d.seguimiento ?? []).length).toBeGreaterThan(10)
      expect((d.calificaciones ?? []).length).toBeGreaterThan(3)
      // Ningun reporte queda en el futuro.
      const hoy = new Date().toISOString().slice(0, 10)
      expect((d.seguimiento ?? []).every((x) => x.fecha.slice(0, 10) <= hoy)).toBe(true)

      const resumen = resumirProyecto(d, PARAMETROS_POR_DEFECTO)
      const personas = desempenoPorPersona(d, resumen)
      const g = desempenoProyecto(d, personas)
      expect(g.lider).not.toBeNull()
      expect(g.aplazamientos).toBeGreaterThan(0)
      expect(g.indiceEquipo).toBeGreaterThan(0)
    }
  })
})

describe('cargarDemoEquipoProyecto', () => {
  it('llena el equipo de un proyecto sin tocar los demas', async () => {
    await sembrarDatos(true)
    const antes = await listarProyectos()
    const objetivo = antes[0]
    const r = await cargarDemoEquipoProyecto(objetivo.id)
    expect(r.personas).toBeGreaterThan(0)
    expect(r.reportes).toBeGreaterThan(0)
    expect((await listarProyectos()).length).toBe(antes.length)

    const d = (await cargarDatosProyecto(objetivo.id))!
    expect(d.equipo.every((m) => !m.porDesignar && m.nombre)).toBe(true)
    expect(d.equipo.filter((m) => m.rolProyecto === 'Lider de proyecto')).toHaveLength(1)
    const resumen = resumirProyecto(d, PARAMETROS_POR_DEFECTO)
    const imp = impactoPorPersona(d, resumen)
    const suma = imp.reduce((s, i) => s + i.aporte, 0)
    expect(Math.abs(suma - resumen.avancePonderado)).toBeLessThan(1)

    // Es repetible: una segunda carga reemplaza, no duplica.
    const r2 = await cargarDemoEquipoProyecto(objetivo.id)
    const d2 = (await cargarDatosProyecto(objetivo.id))!
    expect((d2.seguimiento ?? []).length).toBe(r2.reportes)
  })
})
