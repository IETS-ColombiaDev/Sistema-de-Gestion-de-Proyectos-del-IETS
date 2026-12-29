/**
 * Escrituras del seguimiento del equipo.
 *
 * Un reporte hace dos cosas en una sola operacion de negocio: queda como
 * historia (el reporte) y actualiza la actividad que reporta (avance, fecha
 * fin, alcance, estado declarado). Por eso el cronograma, el tablero y los
 * indicadores se mueven en cuanto alguien reporta: el seguimiento no es un
 * registro paralelo, es la via por la que el equipo alimenta el cronograma.
 */

import { guardarEntidad } from './repo'
import { rutas } from './adapter'
import { puntajeCalificacion } from '@/domain/desempeno'
import { citarClausulas, generaNoConformidad, PENALIZACION_POR_NC, PENALIZACION_SEGUN_ESTADO } from '@/domain/calidad'
import type {
  Actividad,
  Calificacion,
  DimensionCalificacion,
  EntidadBase,
  EstadoTrabajo,
  ISODate,
  MiembroEquipo,
  ReporteSeguimiento,
  TareaActividad,
  TipoReporte,
  TratamientoNoConformidad,
} from '@/domain/types'

export interface DatosReporte {
  tipo: TipoReporte
  avance?: number
  fechaFinNueva?: ISODate | null
  nombreNuevo?: string
  nota: string
  /** Tareas que componen la actividad. Si vienen, el avance es su promedio. */
  tareas?: TareaActividad[]
  /** Obligatoria al aplazar o reformular: tratamiento de la no conformidad. */
  accionCorrectiva?: string
}

/** Tipos de reporte en los que la persona describe las tareas y su avance. */
export const TIPOS_CON_TAREAS: TipoReporte[] = ['Avance', 'Iniciada', 'Completada']

/** Avance de la actividad a partir de sus tareas: promedio simple, 0..100. */
export function avanceDesdeTareas(tareas: TareaActividad[]): number {
  const validas = tareas.filter((t) => t.descripcion.trim())
  if (!validas.length) return 0
  const v = validas.reduce((s, t) => s + Math.max(0, Math.min(100, Number(t.avance) || 0)), 0) / validas.length
  return Math.round(v)
}

/** Limpia las tareas: sin filas vacias, avance entero acotado. */
export function normalizarTareas(tareas: TareaActividad[], completar = false): TareaActividad[] {
  return tareas
    .filter((t) => t.descripcion.trim())
    .map((t) => ({
      ...t,
      id: t.id,
      descripcion: t.descripcion.trim(),
      avance: completar ? 100 : Math.max(0, Math.min(100, Math.round(Number(t.avance) || 0))),
      fechaInicio: t.fechaInicio || null,
      fechaFin: t.fechaFin || null,
    }))
}

/**
 * Las fechas de cada tarea deben caer dentro de la ventana de la actividad.
 * Devuelve el primer problema encontrado, con el numero de la tarea.
 */
export function validarFechasTareas(
  act: Pick<Actividad, 'fechaInicio' | 'fechaFin'>,
  tareas: TareaActividad[],
  fechaFinActividad: string | null = act.fechaFin,
): string | null {
  const ini = act.fechaInicio
  const fin = fechaFinActividad
  for (const [i, t] of tareas.entries()) {
    if (!t.descripcion.trim()) continue
    const n = `Tarea ${i + 1}`
    if (!t.fechaFin) return `${n}: indique la fecha de finalizacion.`
    if (t.fechaInicio && t.fechaInicio > t.fechaFin) return `${n}: la fecha de inicio es posterior a la de fin.`
    if (ini && t.fechaInicio && t.fechaInicio < ini) return `${n}: no puede empezar antes que la actividad (${ini}).`
    if (ini && t.fechaFin < ini) return `${n}: no puede terminar antes de que empiece la actividad (${ini}).`
    if (fin && t.fechaFin > fin) return `${n}: no puede terminar despues que la actividad (${fin}).`
    if (fin && t.fechaInicio && t.fechaInicio > fin) return `${n}: no puede empezar despues de que termine la actividad (${fin}).`
  }
  return null
}

const ESTADO_POR_TIPO: Record<TipoReporte, EstadoTrabajo> = {
  Iniciada: 'En progreso',
  Avance: 'En progreso',
  Completada: 'Completada',
  Aplazada: 'Aplazada',
  Reformulada: 'Reformulada',
  Bloqueada: 'Bloqueada',
}

/** Valida el reporte antes de escribir. Devuelve errores por campo. */
export function validarReporte(act: Actividad, d: DatosReporte): Record<string, string> {
  const e: Record<string, string> = {}
  const hayTareas = Boolean(d.tareas?.some((t) => t.descripcion.trim()))
  if (d.tareas && (TIPOS_CON_TAREAS.includes(d.tipo) || hayTareas)) {
    if (!hayTareas) {
      e.tareas = 'Describa al menos una tarea de la actividad con su porcentaje de avance.'
    } else if (d.tareas.some((t) => t.descripcion.trim() && (!Number.isFinite(Number(t.avance)) || t.avance < 0 || t.avance > 100))) {
      e.tareas = 'El avance de cada tarea va de 0 a 100.'
    } else {
      // Al aplazar, las tareas se reprograman dentro de la NUEVA fecha fin.
      const finVigente = d.tipo === 'Aplazada' && d.fechaFinNueva ? d.fechaFinNueva : act.fechaFin
      const f = validarFechasTareas(act, d.tareas, finVigente)
      if (f) e.tareas = f
    }
  }
  if (!d.nota.trim() && !TIPOS_CON_TAREAS.includes(d.tipo)) {
    e.nota = 'Explique el motivo: queda en la historia de la actividad.'
  }
  if (generaNoConformidad(d.tipo) && !d.accionCorrectiva?.trim()) {
    e.accionCorrectiva = 'Registre la accion correctiva: es obligatoria para tratar la no conformidad (ISO 9001:2015 §10.2).'
  }
  if (d.tipo === 'Avance') {
    const v = Number(d.avance)
    if (!Number.isFinite(v) || v < 0 || v > 100) e.avance = 'El avance va de 0 a 100.'
  }
  if (d.tipo === 'Aplazada') {
    if (!d.fechaFinNueva) e.fechaFinNueva = 'Indique la nueva fecha de finalizacion.'
    else if (act.fechaFin && d.fechaFinNueva <= act.fechaFin) {
      e.fechaFinNueva = 'Aplazar es mover la fecha hacia adelante.'
    }
  }
  if (d.tipo === 'Reformulada' && !d.nombreNuevo?.trim() && !d.fechaFinNueva) {
    e.nombreNuevo = 'Describa el nuevo alcance o indique una nueva fecha.'
  }
  return e
}

export async function registrarReporte(
  act: Actividad,
  miembro: Pick<MiembroEquipo, 'id' | 'nombre' | 'perfil'>,
  d: DatosReporte,
  registradoPor?: string,
): Promise<ReporteSeguimiento> {
  const conTareas =
    Boolean(d.tareas) && (TIPOS_CON_TAREAS.includes(d.tipo) || Boolean(d.tareas?.some((t) => t.descripcion.trim())))
  const tareas = conTareas ? normalizarTareas(d.tareas!, d.tipo === 'Completada') : act.tareas
  let avanceNuevo = act.avance
  if (d.tipo === 'Completada') avanceNuevo = 100
  else if (conTareas && tareas?.length) avanceNuevo = avanceDesdeTareas(tareas)
  else if (d.tipo === 'Avance') avanceNuevo = Math.max(0, Math.min(100, Math.round(Number(d.avance))))
  else if (d.tipo === 'Iniciada') avanceNuevo = Math.max(act.avance, Number(d.avance) || 5)

  const fechaFinNueva =
    (d.tipo === 'Aplazada' || d.tipo === 'Reformulada') && d.fechaFinNueva ? d.fechaFinNueva : act.fechaFin
  const nombreNuevo = d.tipo === 'Reformulada' && d.nombreNuevo?.trim() ? d.nombreNuevo.trim() : act.nombre
  const ahora = new Date().toISOString()

  const reporte = await guardarEntidad<ReporteSeguimiento>(
    rutas.seguimiento(act.proyectoId),
    {
      proyectoId: act.proyectoId,
      actividadId: act.id,
      actividadNombre: nombreNuevo,
      miembroId: miembro.id,
      miembroNombre: miembro.nombre || miembro.perfil,
      tipo: d.tipo,
      fecha: ahora,
      avanceAnterior: act.avance,
      avanceNuevo,
      fechaFinAnterior: act.fechaFin,
      fechaFinNueva,
      nombreAnterior: act.nombre,
      nombreNuevo,
      nota: d.nota.trim(),
      ...(tareas?.length ? { tareas } : {}),
      ...(generaNoConformidad(d.tipo)
        ? {
            noConformidad: {
              clausulas: citarClausulas(d.tipo),
              accionCorrectiva: d.accionCorrectiva?.trim() ?? '',
              penalizacion: PENALIZACION_POR_NC,
              estado: 'Abierta' as const,
            },
          }
        : {}),
      registradoPor,
    },
    {
      proyectoId: act.proyectoId,
      entidad: 'seguimiento',
      etiqueta: `${d.tipo} · ${act.nombre}`,
      tipoCambio: 'Actividad',
      invalidaCalculo: false,
    },
  )

  await guardarEntidad<Actividad>(
    rutas.actividades(act.proyectoId),
    {
      id: act.id,
      avance: avanceNuevo,
      fechaFin: fechaFinNueva,
      nombre: nombreNuevo,
      estadoTrabajo: avanceNuevo >= 100 ? 'Completada' : ESTADO_POR_TIPO[d.tipo],
      ultimoReporteEn: ahora,
      ultimoReporteNota: d.nota.trim() || d.tipo,
      ...(tareas ? { tareas } : {}),
    },
    {
      proyectoId: act.proyectoId,
      entidad: 'actividad',
      etiqueta: `${act.numero}. ${act.nombre}`,
      tipoCambio: 'Actividad',
      comentario: `Seguimiento: ${d.tipo}${d.nota ? ` — ${d.nota}` : ''}`,
    },
  )

  return reporte
}

/**
 * Tratamiento de una no conformidad por el lider, el gestor o el
 * administrador. Solo cambia el bloque noConformidad: el reporte en si es
 * historia y no se reescribe.
 */
export async function tratarNoConformidad(
  r: ReporteSeguimiento,
  tipo: TratamientoNoConformidad['tipo'],
  texto: string,
  tratadoPor: string,
): Promise<void> {
  if (!texto.trim()) throw new Error('Describa la justificacion o la oportunidad de mejora.')
  const tratamiento: TratamientoNoConformidad = {
    tipo,
    texto: texto.trim(),
    tratadoPor,
    tratadoEn: new Date().toISOString(),
  }
  await guardarEntidad<ReporteSeguimiento>(
    rutas.seguimiento(r.proyectoId),
    {
      id: r.id,
      noConformidad: {
        clausulas: r.noConformidad?.clausulas ?? citarClausulas(r.tipo as 'Aplazada' | 'Reformulada'),
        accionCorrectiva: r.noConformidad?.accionCorrectiva ?? '',
        penalizacion: PENALIZACION_SEGUN_ESTADO[tipo],
        estado: tipo,
        tratamiento,
      },
    },
    {
      proyectoId: r.proyectoId,
      entidad: 'seguimiento',
      etiqueta: `No conformidad · ${r.actividadNombre}`,
      tipoCambio: 'Otro',
      comentario: `${tipo}: ${texto.trim()}`,
      invalidaCalculo: false,
    },
  )
}

export async function guardarCalificacion(
  c: Omit<Calificacion, 'puntaje' | keyof EntidadBase> & { id?: string },
): Promise<Calificacion> {
  const puntajes = Object.fromEntries(
    Object.entries(c.puntajes).map(([k, v]) => [k, Math.max(0, Math.min(100, Math.round(Number(v) || 0)))]),
  ) as Record<DimensionCalificacion, number>
  return guardarEntidad<Calificacion>(
    rutas.calificaciones(c.proyectoId),
    { ...c, puntajes, puntaje: puntajeCalificacion(puntajes) },
    {
      proyectoId: c.proyectoId,
      entidad: 'calificacion',
      etiqueta: `${c.miembroNombre}${c.actividadNombre ? ` · ${c.actividadNombre}` : ''}`,
      tipoCambio: 'Otro',
      invalidaCalculo: false,
    },
  )
}
