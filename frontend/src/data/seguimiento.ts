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
import type {
  Actividad,
  Calificacion,
  DimensionCalificacion,
  EntidadBase,
  EstadoTrabajo,
  ISODate,
  MiembroEquipo,
  ReporteSeguimiento,
  TipoReporte,
} from '@/domain/types'

export interface DatosReporte {
  tipo: TipoReporte
  avance?: number
  fechaFinNueva?: ISODate | null
  nombreNuevo?: string
  nota: string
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
  if (!d.nota.trim() && d.tipo !== 'Avance' && d.tipo !== 'Iniciada') {
    e.nota = 'Explique el motivo: queda en la historia de la actividad.'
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
  let avanceNuevo = act.avance
  if (d.tipo === 'Completada') avanceNuevo = 100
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
