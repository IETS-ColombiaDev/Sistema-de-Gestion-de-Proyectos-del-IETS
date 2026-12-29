/**
 * Control de calidad del seguimiento, alineado con NTC-ISO 9001:2015.
 *
 * Aplazar una actividad (incumplir el plazo planificado) o reformularla
 * (cambiar su alcance) se registra como NO CONFORMIDAD frente a lo planificado:
 *  - genera una alerta en el proyecto,
 *  - exige registrar la accion correctiva (numeral 10.2), y
 *  - descuenta puntos del puntaje compuesto de la persona responsable.
 *
 * Las referencias a la norma son orientativas: el sistema apoya el sistema de
 * gestion de calidad del instituto, no lo reemplaza ni certifica conformidad.
 */

import type { EstadoNoConformidad, ReporteSeguimiento, TipoReporte } from './types'

export interface ClausulaISO {
  numeral: string
  titulo: string
}

/** Numerales de ISO 9001:2015 que soportan el tratamiento de cada caso. */
export const CLAUSULAS_ISO: Record<'Aplazada' | 'Reformulada', ClausulaISO[]> = {
  Aplazada: [
    { numeral: '8.1', titulo: 'Planificacion y control operacional' },
    { numeral: '8.7', titulo: 'Control de las salidas no conformes' },
    { numeral: '10.2', titulo: 'No conformidad y accion correctiva' },
  ],
  Reformulada: [
    { numeral: '6.3', titulo: 'Planificacion de los cambios' },
    { numeral: '8.5.6', titulo: 'Control de los cambios' },
    { numeral: '10.2', titulo: 'No conformidad y accion correctiva' },
  ],
}

/** Puntos que descuenta cada no conformidad ABIERTA del puntaje compuesto. */
export const PENALIZACION_POR_NC = 4
/**
 * Descuento segun el tratamiento que le de el lider, el gestor o el administrador:
 *  - Justificada: la causa no es atribuible a la persona → no descuenta.
 *  - Oportunidad de mejora (ISO 9001:2015 §10.3): la falla fue real pero se
 *    convirtio en mejora del proceso → descuenta la mitad.
 */
export const PENALIZACION_SEGUN_ESTADO: Record<EstadoNoConformidad, number> = {
  Abierta: PENALIZACION_POR_NC,
  'Oportunidad de mejora': PENALIZACION_POR_NC / 2,
  Justificada: 0,
}
/** Tope del descuento total por persona, para que un mal periodo no la anule. */
export const PENALIZACION_MAXIMA = 20

export const DISCLAIMER_ISO =
  'Aplazar o reformular una actividad se registra como no conformidad frente a lo planificado, con referencia a la ' +
  'NTC-ISO 9001:2015 (numerales 6.3, 8.1, 8.5.6, 8.7, 10.2 y 10.3). La referencia a la norma es orientativa: apoya el ' +
  'control de calidad del proyecto y no reemplaza los procedimientos del sistema de gestion de calidad del instituto ' +
  'ni constituye una certificacion de conformidad.'

export function generaNoConformidad(tipo: TipoReporte): tipo is 'Aplazada' | 'Reformulada' {
  return tipo === 'Aplazada' || tipo === 'Reformulada'
}

export function citarClausulas(tipo: 'Aplazada' | 'Reformulada'): string {
  return CLAUSULAS_ISO[tipo].map((c) => `ISO 9001:2015 §${c.numeral} ${c.titulo}`).join('; ')
}

/** Reportes que constituyen no conformidad (aplazamientos y reformulaciones). */
export function noConformidades(reportes: ReporteSeguimiento[]): ReporteSeguimiento[] {
  return reportes.filter((r) => generaNoConformidad(r.tipo))
}

/** Estado de la no conformidad; los reportes anteriores al tratamiento cuentan como abiertos. */
export function estadoNC(r: ReporteSeguimiento): EstadoNoConformidad {
  return r.noConformidad?.estado ?? 'Abierta'
}

export function noConformidadesAbiertas(reportes: ReporteSeguimiento[]): ReporteSeguimiento[] {
  return noConformidades(reportes).filter((r) => estadoNC(r) === 'Abierta')
}

/** Descuento total por no conformidades, segun su tratamiento y con tope. */
export function penalizacionNC(reportes: ReporteSeguimiento[]): number {
  const total = noConformidades(reportes).reduce((s, r) => s + PENALIZACION_SEGUN_ESTADO[estadoNC(r)], 0)
  return Math.round(Math.min(PENALIZACION_MAXIMA, total))
}

export const COLOR_ESTADO_NC: Record<EstadoNoConformidad, { fg: string; bg: string }> = {
  Abierta: { fg: '#B91C1C', bg: '#FEE2E2' },
  Justificada: { fg: '#475569', bg: '#F1F5F9' },
  'Oportunidad de mejora': { fg: '#0369A1', bg: '#E0F2FE' },
}
