/**
 * Desempeno del equipo: por persona, por actividad y por proyecto.
 *
 * Toma lo mejor del tracker institucional de actividades —pesos de evaluacion
 * 25/25/20/15/15, auto-calificacion a partir de lo que la persona hizo y
 * ranking compuesto 60 % ejecucion + 40 % calificacion del lider— y lo aplica
 * al cronograma de un proyecto.
 *
 * Todo es derivado: nada de lo que se calcula aqui se guarda. Si una cifra
 * parece injusta, se corrige el dato (el reporte o la calificacion), no el
 * resultado.
 */

import { diffDias } from './fechas'
import { noConformidades, penalizacionNC } from './calidad'
import type { ResumenProyecto } from './reglas'
import {
  DIMENSIONES_CALIFICACION,
  type ActividadCalculada,
  type DatosProyecto,
  type DimensionCalificacion,
  type EstadoTrabajo,
  type MiembroEquipo,
  type ReporteSeguimiento,
} from './types'

// ---------------------------------------------------------------------------
// Calificacion
// ---------------------------------------------------------------------------

export function puntajeCalificacion(puntajes: Record<DimensionCalificacion, number>): number {
  const total = DIMENSIONES_CALIFICACION.reduce(
    (s, d) => s + (Number(puntajes[d.clave]) || 0) * d.peso,
    0,
  )
  return Math.round(total / 100)
}

const acotar = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)))

/**
 * Propuesta de calificacion a partir de los datos: el lider la ajusta, no la
 * reemplaza. Replica la logica del tracker (pesos por estado) y le suma lo que
 * el seguimiento sabe y el tracker no: aplazamientos, reformulaciones y
 * frecuencia de reporte.
 */
export function autoCalificar(
  actividades: ActividadCalculada[],
  reportes: ReporteSeguimiento[],
  corte: string,
): Record<DimensionCalificacion, number> {
  if (actividades.length === 0) {
    return { cumplimiento: 50, calidad: 50, puntualidad: 50, colaboracion: 50, iniciativa: 50 }
  }
  const estado = (a: ActividadCalculada): EstadoTrabajo =>
    a.avance >= 100 ? 'Completada' : (a.estadoTrabajo ?? (a.avance > 0 ? 'En progreso' : 'Sin iniciar'))

  const pesoCumpl: Record<EstadoTrabajo, number> = {
    Completada: 1,
    'En progreso': 0.45,
    Reformulada: 0.5,
    Aplazada: 0.2,
    Bloqueada: 0.25,
    'Sin iniciar': 0,
  }
  // Solo cuenta lo que ya deberia haber empezado: no se castiga el futuro.
  const exigibles = actividades.filter((a) => a.fechaInicio && a.fechaInicio <= corte)
  const base = exigibles.length ? exigibles : actividades
  const cumplimiento = (base.reduce((s, a) => s + pesoCumpl[estado(a)], 0) / base.length) * 100

  const aplazadas = reportes.filter((r) => r.tipo === 'Aplazada').length
  const reformuladas = reportes.filter((r) => r.tipo === 'Reformulada').length
  const retrasadas = actividades.filter((a) => a.estado === 'Retrasada').length
  const completadas = actividades.filter((a) => a.avance >= 100)
  const aTiempo = completadas.filter((a) => completadaATiempo(a, reportes)).length

  const puntualidad =
    (completadas.length ? (aTiempo / completadas.length) * 100 : 70) -
    retrasadas * 8 -
    aplazadas * 6

  const calidad = 100 - reformuladas * 10 - Math.max(0, retrasadas - 1) * 5

  const conReporte = new Set(reportes.map((r) => r.actividadId)).size
  const colaboracion = 55 + Math.min(45, reportes.length * 4) - reportes.filter((r) => r.tipo === 'Bloqueada').length * 5

  const avanceMedio = base.reduce((s, a) => s + a.avance, 0) / base.length
  const iniciativa = 40 + avanceMedio * 0.4 + Math.min(20, conReporte * 4)

  return {
    cumplimiento: acotar(cumplimiento),
    calidad: acotar(calidad),
    puntualidad: acotar(puntualidad),
    colaboracion: acotar(colaboracion),
    iniciativa: acotar(iniciativa),
  }
}

function completadaATiempo(a: ActividadCalculada, reportes: ReporteSeguimiento[]): boolean {
  const cierre = reportes.find((r) => r.actividadId === a.id && r.tipo === 'Completada')
  if (!cierre || !a.fechaFin) return true
  // Se compara contra la fecha comprometida ANTES de cualquier aplazamiento:
  // aplazar no convierte un retraso en puntualidad.
  const aplazos = reportes
    .filter((r) => r.actividadId === a.id && r.tipo === 'Aplazada' && r.fechaFinAnterior)
    .sort((x, y) => x.fecha.localeCompare(y.fecha))
  const original = aplazos[0]?.fechaFinAnterior ?? a.fechaFin
  return cierre.fecha.slice(0, 10) <= original
}

// ---------------------------------------------------------------------------
// Por persona
// ---------------------------------------------------------------------------

export type Semaforo = 'alto' | 'medio' | 'bajo'

export function semaforo(puntaje: number): Semaforo {
  return puntaje >= 80 ? 'alto' : puntaje >= 60 ? 'medio' : 'bajo'
}

export interface DesempenoPersona {
  miembro: MiembroEquipo
  esLider: boolean
  asignadas: number
  completadas: number
  completadasATiempo: number
  enCurso: number
  retrasadas: number
  sinIniciar: number
  aplazamientos: number
  reformulaciones: number
  bloqueos: number
  reportes: number
  avancePromedio: number
  /** 0..100: lo que muestran los datos del cronograma y el seguimiento. */
  indiceEjecucion: number
  /** Promedio de las calificaciones del lider; null si aun no ha calificado. */
  calificacionLider: number | null
  calificaciones: number
  /** 60 % ejecucion + 40 % calificacion (si existe), menos el descuento por no conformidades. */
  compuesto: number
  /** Aplazamientos + reformulaciones reportados (ISO 9001:2015 §10.2). */
  noConformidades: number
  /** Puntos descontados del compuesto por no conformidades. */
  penalizacionNC: number
  semaforo: Semaforo
  actividadActual: ActividadCalculada | null
  ultimoReporte: ReporteSeguimiento | null
  diasSinReportar: number | null
  autoPuntajes: Record<DimensionCalificacion, number>
}

export function desempenoPorPersona(datos: DatosProyecto, resumen: ResumenProyecto): DesempenoPersona[] {
  const corte = datos.proyecto.fechaCorte
  const reportes = datos.seguimiento ?? []
  const calificaciones = datos.calificaciones ?? []

  // El lider es quien tiene el cargo en el equipo. Si nadie lo tiene (proyectos
  // anteriores a los cargos), se reconoce por la cuenta vinculada como lider en la ficha.
  const conCargo = datos.equipo.some((x) => x.rolProyecto === 'Lider de proyecto')
  const esLiderDe = (m: MiembroEquipo) =>
    conCargo
      ? m.rolProyecto === 'Lider de proyecto'
      : datos.proyecto.liderUid != null && m.usuarioUid === datos.proyecto.liderUid

  return datos.equipo
    .filter((m) => !m.porDesignar)
    .map((m) => {
      const acts = resumen.actividades.filter((a) => a.responsableId === m.id && !a.vacia)
      const propios = reportes.filter((r) => r.miembroId === m.id)
      const cals = calificaciones.filter((c) => c.miembroId === m.id)

      const completadas = acts.filter((a) => a.avance >= 100)
      const completadasATiempo = completadas.filter((a) => completadaATiempo(a, propios)).length
      const retrasadas = acts.filter((a) => a.estado === 'Retrasada').length
      const enCurso = acts.filter((a) => a.avance > 0 && a.avance < 100).length
      const sinIniciar = acts.filter((a) => a.avance === 0).length
      const aplazamientos = propios.filter((r) => r.tipo === 'Aplazada').length
      const reformulaciones = propios.filter((r) => r.tipo === 'Reformulada').length
      const bloqueos = propios.filter((r) => r.tipo === 'Bloqueada').length

      const exigibles = acts.filter((a) => a.fechaInicio && a.fechaInicio <= corte)
      const avancePromedio = acts.length
        ? Math.round(acts.reduce((s, a) => s + a.avance, 0) / acts.length)
        : 0

      const autoPuntajes = autoCalificar(acts, propios, corte)
      const indiceEjecucion = acts.length
        ? acotar(
            (exigibles.length
              ? exigibles.reduce((s, a) => s + Math.min(100, (a.avance / Math.max(1, a.avanceEsperado)) * 100), 0) /
                exigibles.length
              : 100) *
              0.5 +
              autoPuntajes.puntualidad * 0.3 +
              autoPuntajes.calidad * 0.2,
          )
        : 0

      const calificacionLider = cals.length
        ? Math.round(cals.reduce((s, c) => s + c.puntaje, 0) / cals.length)
        : null
      const nc = noConformidades(propios).length
      const descuento = penalizacionNC(propios)
      const base =
        calificacionLider == null
          ? indiceEjecucion
          : Math.round(indiceEjecucion * 0.6 + calificacionLider * 0.4)
      const compuesto = acotar(base - descuento)

      const ordenadas = [...acts].sort((a, b) =>
        (a.fechaInicio ?? '').localeCompare(b.fechaInicio ?? ''),
      )
      const ultimoReporte = propios[0] ?? null
      const actividadActual =
        (ultimoReporte && acts.find((a) => a.id === ultimoReporte.actividadId && a.avance < 100)) ||
        ordenadas.find((a) => a.avance < 100 && (a.fechaInicio ?? '') <= corte) ||
        ordenadas.find((a) => a.avance < 100) ||
        null

      return {
        miembro: m,
        esLider: esLiderDe(m),
        asignadas: acts.length,
        completadas: completadas.length,
        completadasATiempo,
        enCurso,
        retrasadas,
        sinIniciar,
        aplazamientos,
        reformulaciones,
        bloqueos,
        reportes: propios.length,
        avancePromedio,
        indiceEjecucion,
        calificacionLider,
        calificaciones: cals.length,
        compuesto,
        noConformidades: nc,
        penalizacionNC: descuento,
        semaforo: semaforo(compuesto),
        actividadActual,
        ultimoReporte,
        diasSinReportar: ultimoReporte ? Math.max(0, diffDias(ultimoReporte.fecha.slice(0, 10), corte)) : null,
        autoPuntajes,
      }
    })
    .sort((a, b) => b.compuesto - a.compuesto || b.completadas - a.completadas)
}

// ---------------------------------------------------------------------------
// Por actividad
// ---------------------------------------------------------------------------

export interface DesempenoActividad {
  actividad: ActividadCalculada
  responsable: string
  reportes: number
  aplazamientos: number
  reformulaciones: number
  bloqueos: number
  diasAplazados: number
  ultimoReporte: ReporteSeguimiento | null
  calificacion: number | null
  estadoTrabajo: EstadoTrabajo
}

export function desempenoPorActividad(
  datos: DatosProyecto,
  resumen: ResumenProyecto,
): DesempenoActividad[] {
  const reportes = datos.seguimiento ?? []
  const calificaciones = datos.calificaciones ?? []
  return resumen.actividades
    .filter((a) => !a.vacia)
    .map((a) => {
      const propios = reportes.filter((r) => r.actividadId === a.id)
      const cals = calificaciones.filter((c) => c.actividadId === a.id)
      const aplazos = propios.filter((r) => r.tipo === 'Aplazada')
      return {
        actividad: a,
        responsable: a.responsableNombre || 'Sin responsable',
        reportes: propios.length,
        aplazamientos: aplazos.length,
        reformulaciones: propios.filter((r) => r.tipo === 'Reformulada').length,
        bloqueos: propios.filter((r) => r.tipo === 'Bloqueada').length,
        diasAplazados: aplazos.reduce(
          (s, r) =>
            s + (r.fechaFinAnterior && r.fechaFinNueva ? Math.max(0, diffDias(r.fechaFinAnterior, r.fechaFinNueva)) : 0),
          0,
        ),
        ultimoReporte: propios[0] ?? null,
        calificacion: cals.length ? Math.round(cals.reduce((s, c) => s + c.puntaje, 0) / cals.length) : null,
        estadoTrabajo:
          a.avance >= 100 ? 'Completada' : (a.estadoTrabajo ?? (a.avance > 0 ? 'En progreso' : 'Sin iniciar')),
      }
    })
}

// ---------------------------------------------------------------------------
// Por proyecto
// ---------------------------------------------------------------------------

export interface DesempenoProyecto {
  lider: DesempenoPersona | null
  personas: number
  /** Promedio del compuesto ponderado por actividades asignadas. */
  indiceEquipo: number
  completadas: number
  asignadas: number
  tasaATiempo: number | null
  aplazamientos: number
  reformulaciones: number
  bloqueos: number
  reportes: number
  reportesUltimos7: number
  calificadas: number
}

export function desempenoProyecto(
  datos: DatosProyecto,
  personas: DesempenoPersona[],
): DesempenoProyecto {
  const corte = datos.proyecto.fechaCorte
  const reportes = datos.seguimiento ?? []
  const peso = personas.reduce((s, p) => s + Math.max(1, p.asignadas), 0)
  const completadas = personas.reduce((s, p) => s + p.completadas, 0)
  const aTiempo = personas.reduce((s, p) => s + p.completadasATiempo, 0)
  return {
    lider: personas.find((p) => p.esLider) ?? null,
    personas: personas.length,
    indiceEquipo: peso
      ? Math.round(personas.reduce((s, p) => s + p.compuesto * Math.max(1, p.asignadas), 0) / peso)
      : 0,
    completadas,
    asignadas: personas.reduce((s, p) => s + p.asignadas, 0),
    tasaATiempo: completadas ? Math.round((aTiempo / completadas) * 100) : null,
    aplazamientos: reportes.filter((r) => r.tipo === 'Aplazada').length,
    reformulaciones: reportes.filter((r) => r.tipo === 'Reformulada').length,
    bloqueos: reportes.filter((r) => r.tipo === 'Bloqueada').length,
    reportes: reportes.length,
    reportesUltimos7: reportes.filter((r) => diffDias(r.fecha.slice(0, 10), corte) <= 7).length,
    calificadas: (datos.calificaciones ?? []).length,
  }
}

// ---------------------------------------------------------------------------
// Impacto individual en el avance general (RN-04 descompuesto por persona)
// ---------------------------------------------------------------------------

export interface ImpactoPersona {
  miembroId: string
  nombre: string
  /** % del plan (en duracion) que esta a cargo de la persona. */
  pesoPlan: number
  /** Puntos porcentuales que la persona ya aporto al avance ponderado. */
  aporte: number
  /** Puntos que el plan esperaba que aportara a la fecha de corte. */
  aporteEsperado: number
  /** Puntos que aun le faltan para cerrar su parte del plan. */
  pendiente: number
  /** aporte - aporteEsperado: negativo = frena el avance general. */
  brecha: number
  /** Participacion de la persona en el avance logrado por todo el equipo (0..100). */
  participacion: number
}

/**
 * Descompone el avance ponderado del proyecto por responsable. Usa la misma
 * regla que el avance general (duracion x avance / duracion total), asi que la
 * suma de los aportes individuales es exactamente el avance del proyecto: cada
 * reporte de una persona mueve su aporte y, con el, el avance general.
 */
export function impactoPorPersona(datos: DatosProyecto, resumen: ResumenProyecto): ImpactoPersona[] {
  const vigentes = resumen.actividades.filter((a) => !a.vacia && a.duracion > 0)
  const total = vigentes.reduce((s, a) => s + a.duracion, 0)
  if (total === 0) return []
  const r1 = (n: number) => Math.round(n * 10) / 10
  const filas = datos.equipo
    .filter((m) => !m.porDesignar)
    .map((m) => {
      const propias = vigentes.filter((a) => a.responsableId === m.id)
      const dur = propias.reduce((s, a) => s + a.duracion, 0)
      const logrado = propias.reduce((s, a) => s + a.duracion * (Number(a.avance) || 0), 0) / total
      const esperado = propias.reduce((s, a) => s + a.duracion * (Number(a.avanceEsperado) || 0), 0) / total
      const peso = (dur / total) * 100
      return {
        miembroId: m.id,
        nombre: m.nombre || m.perfil,
        pesoPlan: r1(peso),
        aporte: r1(logrado),
        aporteEsperado: r1(esperado),
        pendiente: r1(Math.max(0, peso - logrado)),
        brecha: r1(logrado - esperado),
        participacion: 0,
      }
    })
  const sumaAporte = filas.reduce((s, f) => s + f.aporte, 0)
  return filas
    .map((f) => ({ ...f, participacion: sumaAporte ? r1((f.aporte / sumaAporte) * 100) : 0 }))
    .sort((a, b) => b.aporte - a.aporte || b.pesoPlan - a.pesoPlan)
}

// ---------------------------------------------------------------------------
// Pareto generico por conteo
// ---------------------------------------------------------------------------

export interface LineaParetoConteo {
  clave: string
  importe: number
  participacion: number
  acumulada: number
  enElNucleo: boolean
}

/** Ordena de mayor a menor y marca el "pocos vitales" que explica el 80 %. */
export function paretoConteos(items: { clave: string; valor: number }[], max = 12): LineaParetoConteo[] {
  const positivos = items.filter((i) => i.valor > 0).sort((a, b) => b.valor - a.valor)
  const total = positivos.reduce((s, i) => s + i.valor, 0)
  if (total <= 0) return []
  let acc = 0
  let cerrado = false
  return positivos.slice(0, max).map((i) => {
    const participacion = (i.valor / total) * 100
    acc += participacion
    const enElNucleo = !cerrado
    if (acc >= 80) cerrado = true
    return {
      clave: i.clave,
      importe: i.valor,
      participacion: Math.round(participacion * 10) / 10,
      acumulada: Math.round(Math.min(100, acc) * 10) / 10,
      enElNucleo,
    }
  })
}

/** Agrupa y cuenta. */
export function contarPor<T>(items: T[], clave: (t: T) => string): { clave: string; valor: number }[] {
  const m = new Map<string, number>()
  items.forEach((i) => {
    const k = clave(i)
    m.set(k, (m.get(k) ?? 0) + 1)
  })
  return [...m.entries()].map(([k, v]) => ({ clave: k, valor: v }))
}

export const COLOR_SEMAFORO: Record<Semaforo, string> = {
  alto: '#15803D',
  medio: '#CA8A04',
  bajo: '#DC2626',
}

export const COLOR_REPORTE: Record<string, { fg: string; bg: string }> = {
  Iniciada: { fg: '#1D4ED8', bg: '#DBEAFE' },
  Avance: { fg: '#4338CA', bg: '#E0E7FF' },
  Completada: { fg: '#15803D', bg: '#DCFCE7' },
  Aplazada: { fg: '#B45309', bg: '#FEF3C7' },
  Reformulada: { fg: '#7C3AED', bg: '#EDE9FE' },
  Bloqueada: { fg: '#B91C1C', bg: '#FEE2E2' },
  'Sin iniciar': { fg: '#475569', bg: '#F1F5F9' },
  'En progreso': { fg: '#4338CA', bg: '#E0E7FF' },
}
