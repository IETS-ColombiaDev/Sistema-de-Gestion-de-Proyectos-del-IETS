/**
 * Carga de demostracion del seguimiento de equipos.
 *
 * Deja el entorno local con:
 *  - el directorio de personal (planta + contratistas ficticios),
 *  - DOS proyectos: el de referencia (el que ya existia) y uno nuevo,
 *  - cada uno con lider, cargos en el proyecto, reportes de seguimiento
 *    (avances, completadas, aplazadas, reformuladas, bloqueadas) y
 *    calificaciones del lider, para que el ranking y los Pareto tengan datos.
 *
 * Reemplaza todo lo que hubiera en el entorno local. Solo para demostracion.
 */

import { rutas, type DocumentoBase } from './adapter'
import { obtenerAdaptador } from './backend'
import { sembrarDatos, vaciarEntorno } from './seed'
import { PERSONAL_DEMO, personaDemo } from './demoPersonal'
import { puntajeCalificacion } from '@/domain/desempeno'
import { LISTAS_CHEQUEO_POR_DEFECTO } from '@/domain/catalogos'
import { hoyISO, sumarDias, sumarMeses } from '@/domain/fechas'
import type {
  Actividad,
  Calificacion,
  DimensionCalificacion,
  EstadoTrabajo,
  Fase,
  Hito,
  MiembroEquipo,
  Persona,
  Proyecto,
  RegistroPresupuestal,
  ReporteSeguimiento,
  Riesgo,
  RolEnProyecto,
  TipoReporte,
} from '@/domain/types'

const AHORA = () => new Date().toISOString()
const meta = (uid = 'sistema') => ({
  creadoEn: AHORA(),
  creadoPor: uid,
  actualizadoEn: AHORA(),
  actualizadoPor: uid,
  eliminado: false,
})

/** Generador determinista: la demo sale igual cada vez. */
function aleatorio(semilla: number) {
  let s = semilla
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const enHora = (fecha: string, hora: number) => `${fecha}T${String(hora).padStart(2, '0')}:15:00.000Z`

export interface ResultadoDemo {
  proyectos: number
  personas: number
  reportes: number
  calificaciones: number
}

export async function cargarDemoSeguimiento(): Promise<ResultadoDemo> {
  await vaciarEntorno()
  await sembrarDatos(true, { proyectosAdicionales: false })
  const ad = await obtenerAdaptador()

  // --- Directorio de personal ---
  const personal: Persona[] = PERSONAL_DEMO.map((p) => ({
    ...meta(),
    id: p.id,
    nombre: p.nombre,
    cargo: p.cargo,
    vinculacion: p.vinculacion,
    color: p.color,
    activo: true,
  }))
  await ad.guardarLote(rutas.personal(), personal as unknown as DocumentoBase[])

  let reportes = 0
  let calificaciones = 0

  // =========================================================================
  // Proyecto 1: el de referencia, re-asignado con personal del directorio
  // =========================================================================
  const p1 = 'pry-referencia'
  const asignacion1: Record<string, { persona: string; rol: RolEnProyecto }> = {
    'Lider de proyecto': { persona: 'Cesar Huerfano Herrera', rol: 'Lider de proyecto' },
    'Gestor de proyecto': { persona: 'Julian Rodriguez Artunduaga', rol: 'Gestor de proyecto' },
    'Analista de evaluacion': { persona: 'Laura Herrera Fajardo', rol: 'Analista' },
    Metodologa: { persona: 'Adriana Ardila Sierra', rol: 'Metodologo' },
    'Economista de la salud': { persona: 'Grey Ceballos Garcia', rol: 'Coordinador tecnico' },
    'Especialista en informacion': { persona: 'Valentina Rueda Ospina', rol: 'Apoyo tecnico' },
    'Analista junior': { persona: 'Mateo Salcedo Rios', rol: 'Analista' },
    Editora: { persona: 'Natalia Cardenas Prieto', rol: 'Apoyo tecnico' },
  }
  const equipo1 = (await ad.listar<MiembroEquipo & DocumentoBase>(rutas.equipo(p1))).map((m) => {
    const a = asignacion1[m.perfil]
    if (!a) return m
    const per = personaDemo(a.persona)
    return {
      ...m,
      nombre: per.nombre,
      porDesignar: false,
      personaId: per.id,
      cargoInstitucional: per.cargo,
      rolProyecto: a.rol,
      estadoVinculacion: per.vinculacion,
    }
  })
  await ad.guardarLote(rutas.equipo(p1), equipo1)
  const lider1 = equipo1.find((m) => m.rolProyecto === 'Lider de proyecto')!
  await renombrarResponsables(p1, equipo1, lider1.nombre)

  const acts1 = await ad.listar<Actividad & DocumentoBase>(rutas.actividades(p1))
  const r1 = generarSeguimiento(p1, acts1, equipo1, 11)
  await ad.guardarLote(rutas.actividades(p1), r1.actividades as unknown as DocumentoBase[])
  await ad.guardarLote(rutas.seguimiento(p1), r1.reportes as unknown as DocumentoBase[])
  const c1 = generarCalificaciones(p1, r1.actividades, equipo1, lider1, r1.reportes, 5)
  await ad.guardarLote(rutas.calificaciones(p1), c1 as unknown as DocumentoBase[])
  reportes += r1.reportes.length
  calificaciones += c1.length

  // =========================================================================
  // Proyecto 2: guia de practica clinica (nuevo, ficticio)
  // =========================================================================
  const p2 = 'pry-demo-gpc'
  const hoy = hoyISO()
  const inicio2 = sumarDias(hoy, -95)
  const fases2: Fase[] = [
    'Alistamiento',
    'Formulacion de preguntas',
    'Busqueda y seleccion',
    'Sintesis de evidencia',
    'Recomendaciones',
    'Validacion y socializacion',
  ].map((nombre, i) => ({ id: `g${i + 1}`, orden: i + 1, nombre, activa: true }))

  const integrantes2: { persona: string; perfil: string; rol: RolEnProyecto; horas: number; tarifa: number }[] = [
    { persona: 'Sandra Echeverry Coral', perfil: 'Lider clinica de la guia', rol: 'Lider de proyecto', horas: 70, tarifa: 92_000 },
    { persona: 'Rosanna Camerano Ruiz', perfil: 'Metodologa de guias', rol: 'Metodologo', horas: 110, tarifa: 70_000 },
    { persona: 'Jeisson Parra Marino', perfil: 'Economista de la salud', rol: 'Coordinador tecnico', horas: 80, tarifa: 82_000 },
    { persona: 'Luis Fandino Rojas', perfil: 'Epidemiologo', rol: 'Analista', horas: 140, tarifa: 58_000 },
    { persona: 'Jose Millan Cano', perfil: 'Quimico farmaceutico', rol: 'Analista', horas: 90, tarifa: 56_000 },
    { persona: 'Eliana Montes Barragan', perfil: 'Gestion de calidad y proyectos', rol: 'Gestor de proyecto', horas: 50, tarifa: 60_000 },
    { persona: 'Camilo Restrepo Vega', perfil: 'Experto clinico', rol: 'Asesor externo', horas: 30, tarifa: 120_000 },
    { persona: 'Lorena Pacheco Duran', perfil: 'Bioestadistica', rol: 'Apoyo tecnico', horas: 60, tarifa: 64_000 },
    { persona: 'Juliana Tobon Mesa', perfil: 'Apoyo metodologico', rol: 'Apoyo administrativo', horas: 120, tarifa: 34_000 },
  ]
  const equipo2: MiembroEquipo[] = integrantes2.map((it, i) => {
    const per = personaDemo(it.persona)
    return {
      ...meta('u-lider'),
      id: `${p2}-eq${i + 1}`,
      proyectoId: p2,
      perfil: it.perfil,
      nombre: per.nombre,
      porDesignar: false,
      usuarioUid: i === 0 ? 'u-lider' : i === 5 ? 'u-gestor' : i === 3 ? 'u-miembro' : null,
      dedicacionHorasMes: it.horas,
      mesesVinculacion: 8,
      estadoVinculacion: per.vinculacion,
      costoHora: it.tarifa,
      rolProyecto: it.rol,
      personaId: per.id,
      cargoInstitucional: per.cargo,
    }
  })
  const lider2 = equipo2[0]

  const proyecto2: Proyecto = {
    ...meta('u-lider'),
    id: p2,
    codigo: 'GPC-2026-004',
    nombre: 'Guia de practica clinica — manejo integral de diabetes tipo 2',
    tecnologiaObjeto: 'Guia de practica clinica (demostracion)',
    alcance:
      'Actualizacion de recomendaciones de manejo farmacologico y no farmacologico de diabetes tipo 2 en adultos, con evaluacion economica de las intervenciones priorizadas.',
    objetivoGeneral:
      'Formular recomendaciones basadas en evidencia para el manejo integral de la diabetes tipo 2 en el contexto colombiano.',
    objetivosEspecificos: [
      { id: 'oe1', orden: 1, texto: 'Formular y priorizar las preguntas clinicas con el grupo desarrollador.' },
      { id: 'oe2', orden: 2, texto: 'Sintetizar la evidencia y graduar su certeza con GRADE.' },
      { id: 'oe3', orden: 3, texto: 'Validar las recomendaciones con expertos y partes interesadas.' },
    ],
    marcoMetodologico: 'Manual metodologico para la elaboracion de guias de practica clinica (GRADE).',
    productosComprometidos: [
      { id: 'pc1', orden: 1, nombre: 'Documento de alcance y preguntas' },
      { id: 'pc2', orden: 2, nombre: 'Perfiles de evidencia GRADE' },
      { id: 'pc3', orden: 3, nombre: 'Guia completa y version para pacientes' },
    ],
    entidadEjecutora: 'Instituto de Evaluacion Tecnologica en Salud',
    financiador: 'Convenio de demostracion',
    liderUid: 'u-lider',
    liderNombre: lider2.nombre,
    fechaInicio: inicio2,
    fechaEntregaFinal: sumarDias(inicio2, 240),
    fechaCorte: hoy,
    estado: 'activo',
    fases: fases2,
    modoCalculo: 'saneado',
    accesos: { 'u-lider': 'lider', 'u-gestor': 'gestor', 'u-miembro': 'miembro' },
    presupuestoTotal: 310_000_000,
    moneda: 'COP',
    recalculoPendiente: false,
    recalculadoEn: AHORA(),
  }
  await ad.guardar(rutas.proyectos(), proyecto2 as unknown as DocumentoBase)
  await ad.guardarLote(rutas.equipo(p2), equipo2 as unknown as DocumentoBase[])

  // [fase, nombre, indiceResponsable, offset, duracion, avance]
  const plantilla2: [number, string, number, number, number, number][] = [
    [1, 'Conformacion del grupo desarrollador de la guia', 0, 0, 8, 100],
    [1, 'Declaracion de conflictos de interes', 5, 3, 8, 100],
    [2, 'Formulacion de preguntas clinicas PICO', 1, 10, 14, 100],
    [2, 'Priorizacion de desenlaces con el panel', 0, 22, 10, 100],
    [2, 'Documento de alcance aprobado', 5, 30, 8, 100],
    [3, 'Diseno de estrategias de busqueda', 7, 36, 10, 100],
    [3, 'Busqueda de guias y revisiones sistematicas', 3, 44, 14, 100],
    [3, 'Tamizaje de referencias', 3, 56, 16, 85],
    [3, 'Evaluacion de calidad AGREE II', 1, 60, 14, 70],
    [4, 'Extraccion de datos de estudios', 4, 70, 18, 55],
    [4, 'Metaanalisis de desenlaces criticos', 7, 80, 16, 35],
    [4, 'Perfiles de evidencia GRADE', 1, 88, 18, 20],
    [4, 'Evaluacion economica de intervenciones priorizadas', 2, 75, 30, 40],
    [5, 'Panel de expertos: de la evidencia a la decision', 6, 110, 12, 0],
    [5, 'Redaccion de recomendaciones', 0, 118, 20, 0],
    [6, 'Validacion externa', 6, 140, 20, 0],
    [6, 'Version para pacientes', 8, 150, 16, 0],
    [6, 'Socializacion de la guia', 5, 170, 14, 0],
    [6, 'Seguimiento y control del proyecto', 5, 0, 240, 40],
  ]
  const acts2: Actividad[] = plantilla2.map(([fase, nombre, resp, off, dur, avance], i) => ({
    ...meta('u-gestor'),
    id: `${p2}-act${String(i + 1).padStart(3, '0')}`,
    proyectoId: p2,
    numero: i + 1,
    orden: i + 1,
    faseId: `g${fase}`,
    nombre,
    responsableId: equipo2[resp].id,
    responsableNombre: equipo2[resp].nombre,
    apoyoIds: [],
    fechaInicio: sumarDias(inicio2, off),
    fechaFin: sumarDias(inicio2, off + dur),
    avance,
    predecesoras: i > 0 && i < plantilla2.length - 1 ? [`${p2}-act${String(i).padStart(3, '0')}`] : [],
  }))
  const r2 = generarSeguimiento(p2, acts2, equipo2, 23)
  await ad.guardarLote(rutas.actividades(p2), r2.actividades as unknown as DocumentoBase[])
  await ad.guardarLote(rutas.seguimiento(p2), r2.reportes as unknown as DocumentoBase[])
  const c2 = generarCalificaciones(p2, r2.actividades, equipo2, lider2, r2.reportes, 9)
  await ad.guardarLote(rutas.calificaciones(p2), c2 as unknown as DocumentoBase[])
  reportes += r2.reportes.length
  calificaciones += c2.length

  const hitos2: Hito[] = [
    ['Documento de alcance aprobado', 38, 'Cumplido', 39],
    ['Busqueda de evidencia cerrada', 58, 'Cumplido con retraso', 63],
    ['Perfiles GRADE completos', 106, 'Pendiente', null],
    ['Recomendaciones formuladas', 138, 'Pendiente', null],
    ['Guia validada y socializada', 184, 'Pendiente', null],
  ].map(([d, dias, estado, real], i) => ({
    ...meta('u-lider'),
    id: `${p2}-hit${i + 1}`,
    proyectoId: p2,
    orden: i + 1,
    descripcion: d as string,
    criterioCumplimiento: 'Acta o documento aprobado por el lider.',
    fechaProgramada: sumarDias(inicio2, dias as number),
    fechaReal: real == null ? null : sumarDias(inicio2, real as number),
    estado: estado as Hito['estado'],
    condicionante: i % 2 === 0,
    actividadesIds: [],
    responsableNombre: lider2.nombre,
    evidencias: [],
  }))
  await ad.guardarLote(rutas.hitos(p2), hitos2 as unknown as DocumentoBase[])

  const riesgos2: Riesgo[] = [
    ['Cronograma', 'Baja disponibilidad del panel de expertos clinicos.', 4, 4, 'En mitigacion'],
    ['Tecnico', 'Evidencia local escasa para desenlaces de largo plazo.', 3, 4, 'Identificado'],
    ['Talento humano', 'Rotacion de contratistas del equipo de sintesis.', 3, 3, 'Identificado'],
    ['Calidad', 'Heterogeneidad alta en el metaanalisis.', 3, 5, 'Materializado'],
  ].map(([cat, desc, p, imp, est], i) => ({
    ...meta('u-gestor'),
    id: `${p2}-rsg${i + 1}`,
    proyectoId: p2,
    codigo: `R-${String(i + 1).padStart(3, '0')}`,
    categoria: cat as string,
    descripcion: desc as string,
    probabilidad: p as number,
    impacto: imp as number,
    planRespuesta: 'Plan de respuesta definido por el lider.',
    responsableNombre: lider2.nombre,
    estado: est as Riesgo['estado'],
    fechaIdentificacion: sumarDias(inicio2, 5 + i * 9),
    historial: [],
  }))
  await ad.guardarLote(rutas.riesgos(p2), riesgos2 as unknown as DocumentoBase[])

  const presupuesto2: RegistroPresupuestal[] = [3, 2, 1, 0].map((k, i) => ({
    ...meta('u-lider'),
    id: `${p2}-pre${i + 1}`,
    proyectoId: p2,
    periodo: sumarMeses(hoy, -k).slice(0, 7),
    rubro: i % 2 === 0 ? 'Talento humano' : 'Servicios profesionales',
    fuente: 'Convenio',
    programado: 38_000_000,
    ejecutado: [31_000_000, 36_500_000, 41_000_000, 22_000_000][i],
    responsableNombre: lider2.nombre,
  }))
  await ad.guardarLote(rutas.presupuesto(p2), presupuesto2 as unknown as DocumentoBase[])

  return { proyectos: 2, personas: personal.length, reportes, calificaciones }
}

// ---------------------------------------------------------------------------

async function renombrarResponsables(proyectoId: string, equipo: MiembroEquipo[], liderNombre: string) {
  const ad = await obtenerAdaptador()
  const porId = new Map(equipo.map((m) => [m.id, m]))
  const acts = await ad.listar<Actividad & DocumentoBase>(rutas.actividades(proyectoId))
  await ad.guardarLote(
    rutas.actividades(proyectoId),
    acts.map((a) => ({
      ...a,
      responsableNombre: (a.responsableId && porId.get(a.responsableId)?.nombre) || a.responsableNombre,
    })),
  )
  for (const col of [rutas.hitos(proyectoId), rutas.riesgos(proyectoId)]) {
    const docs = await ad.listar<DocumentoBase>(col)
    await ad.guardarLote(col, docs.map((d) => ({ ...d, responsableNombre: liderNombre })))
  }
  const p = await ad.obtener<Proyecto & DocumentoBase>(rutas.proyectos(), proyectoId)
  if (p) await ad.guardar(rutas.proyectos(), { ...p, liderNombre })
}

/**
 * Historia de reportes coherente con el avance de cada actividad: quien
 * completo, reporto completado; quien va a medias, reporto avances. Sobre esa
 * base se siembran aplazamientos, reformulaciones y bloqueos, distribuidos de
 * forma desigual para que el Pareto muestre concentracion.
 */
function generarSeguimiento(
  proyectoId: string,
  actividades: Actividad[],
  equipo: MiembroEquipo[],
  semilla: number,
): { actividades: Actividad[]; reportes: ReporteSeguimiento[] } {
  actividades = actividades.map(marcarEntregableDemo)
  const rnd = aleatorio(semilla)
  const hoy = hoyISO()
  const porId = new Map(equipo.map((m) => [m.id, m]))
  const reportes: ReporteSeguimiento[] = []
  // Algunas personas aplazan mas que otras: asi el Pareto tiene "pocos vitales".
  const propension = new Map(equipo.map((m, i) => [m.id, [0.55, 0.1, 0.35, 0.05, 0.45, 0.15, 0.6, 0.2, 0.3][i % 9]]))
  let n = 0

  const salida = actividades.map((a) => {
    const m = a.responsableId ? porId.get(a.responsableId) : undefined
    if (!m || !a.fechaInicio || !a.fechaFin || a.fechaInicio > hoy || a.avance === 0) return a
    const lim = (f: string) => (f > hoy ? hoy : f)
    const nuevo = (tipo: TipoReporte, fecha: string, extra: Partial<ReporteSeguimiento>, avAnt: number, avNue: number) => {
      reportes.push({
        ...meta(m.usuarioUid ?? 'sistema'),
        id: `${proyectoId}-seg${String(++n).padStart(4, '0')}`,
        proyectoId,
        actividadId: a.id,
        actividadNombre: a.nombre,
        miembroId: m.id,
        miembroNombre: m.nombre,
        tipo,
        fecha: enHora(lim(fecha), 13 + (n % 8)),
        avanceAnterior: avAnt,
        avanceNuevo: avNue,
        fechaFinAnterior: a.fechaFin,
        fechaFinNueva: a.fechaFin,
        nombreAnterior: a.nombre,
        nombreNuevo: a.nombre,
        nota: '',
        ...extra,
      })
    }

    const p = propension.get(m.id) ?? 0.2
    let estado: EstadoTrabajo = a.avance >= 100 ? 'Completada' : 'En progreso'
    let nombre = a.nombre

    nuevo('Iniciada', sumarDias(a.fechaInicio, 1), { nota: 'Inicio de la actividad.' }, 0, Math.min(a.avance, 10))

    // Aplazamiento: la fecha comprometida original era anterior.
    if (rnd() < p) {
      const dias = 5 + Math.round(rnd() * 12)
      const original = sumarDias(a.fechaFin, -dias)
      nuevo(
        'Aplazada',
        sumarDias(original, -2),
        {
          fechaFinAnterior: original,
          fechaFinNueva: a.fechaFin,
          nota: ['Dependencia externa sin respuesta.', 'Sobrecarga con otra actividad del proyecto.', 'Insumos recibidos tarde.'][n % 3],
        },
        Math.min(a.avance, 30),
        Math.min(a.avance, 30),
      )
    }
    // Reformulacion: cambia el alcance (el nombre conserva el texto nuevo).
    if (rnd() < p * 0.45) {
      const nuevoNombre = `${a.nombre} (alcance ajustado)`
      nuevo(
        'Reformulada',
        sumarDias(a.fechaInicio, 4),
        { nombreAnterior: a.nombre, nombreNuevo: nuevoNombre, nota: 'Se ajusto el alcance con el lider.' },
        Math.min(a.avance, 20),
        Math.min(a.avance, 20),
      )
      nombre = nuevoNombre
      if (a.avance < 100) estado = 'Reformulada'
    }

    const mitad = sumarDias(a.fechaInicio, Math.max(2, Math.round((Date.parse(a.fechaFin) - Date.parse(a.fechaInicio)) / 864e5 / 2)))
    if (a.avance > 15) {
      nuevo('Avance', mitad, { nota: 'Avance parcial reportado.' }, 10, Math.min(a.avance, Math.max(40, Math.round(a.avance * 0.6))))
    }
    if (a.avance >= 100) {
      // Algunos cierran tarde: la puntualidad debe poder distinguirlos.
      const tarde = rnd() < p ? Math.round(1 + rnd() * 6) : -Math.round(rnd() * 2)
      nuevo('Completada', sumarDias(a.fechaFin, tarde), { nota: 'Entregable cargado en el repositorio.' }, Math.round(a.avance * 0.8), 100)
    } else {
      if (rnd() < p * 0.5) {
        nuevo('Bloqueada', sumarDias(hoy, -1 - Math.round(rnd() * 4)), { nota: 'Pendiente de insumo de otra area.' }, a.avance, a.avance)
        estado = 'Bloqueada'
      } else {
        nuevo('Avance', sumarDias(hoy, -Math.round(rnd() * 5)), { nota: 'Actualizacion semanal.' }, Math.round(a.avance * 0.7), a.avance)
      }
    }

    const ultimo = reportes.filter((r) => r.actividadId === a.id).sort((x, y) => y.fecha.localeCompare(x.fecha))[0]
    if (ultimo?.tipo === 'Aplazada') estado = 'Aplazada'
    const tareas = tareasDemo(a, m, n)
    if (ultimo && (ultimo.tipo === 'Avance' || ultimo.tipo === 'Completada')) ultimo.tareas = tareas
    return {
      ...a,
      tareas,
      nombre,
      estadoTrabajo: estado,
      ultimoReporteEn: ultimo?.fecha,
      ultimoReporteNota: ultimo?.nota,
    }
  })
  return { actividades: salida, reportes }
}

function generarCalificaciones(
  proyectoId: string,
  actividades: Actividad[],
  equipo: MiembroEquipo[],
  lider: MiembroEquipo,
  reportes: ReporteSeguimiento[],
  semilla: number,
): Calificacion[] {
  const rnd = aleatorio(semilla)
  const hoy = hoyISO()
  const salida: Calificacion[] = []
  let n = 0
  for (const m of equipo) {
    if (m.id === lider.id || m.porDesignar) continue
    const aplazos = reportes.filter((r) => r.miembroId === m.id && r.tipo === 'Aplazada').length
    const base = 88 - aplazos * 6 + Math.round(rnd() * 10)
    const hechas = actividades.filter((a) => a.responsableId === m.id && a.avance >= 100).slice(0, 2)
    const objetivos: (Actividad | null)[] = [null, ...hechas]
    for (const act of objetivos) {
      const v = (k: number) => Math.max(40, Math.min(100, base + Math.round((rnd() - 0.5) * k)))
      const puntajes: Record<DimensionCalificacion, number> = {
        cumplimiento: v(14),
        calidad: v(16),
        puntualidad: v(20) - aplazos * 3,
        colaboracion: v(10),
        iniciativa: v(14),
      }
      salida.push({
        ...meta(lider.usuarioUid ?? 'sistema'),
        id: `${proyectoId}-cal${String(++n).padStart(3, '0')}`,
        proyectoId,
        miembroId: m.id,
        miembroNombre: m.nombre,
        actividadId: act?.id ?? null,
        actividadNombre: act?.nombre,
        evaluadorId: lider.id,
        evaluadorNombre: lider.nombre,
        fecha: sumarDias(hoy, -Math.round(rnd() * 20)),
        puntajes,
        puntaje: puntajeCalificacion(puntajes),
        comentario: act ? 'Calificacion del entregable de la actividad.' : 'Valoracion general del periodo.',
        autoCalculada: false,
      })
    }
  }
  return salida
}


// ---------------------------------------------------------------------------
// Demo de equipo para UN proyecto (sin tocar el resto del entorno)
// ---------------------------------------------------------------------------

export interface ResultadoDemoEquipo {
  personas: number
  actividades: number
  reportes: number
  calificaciones: number
}

/** Perfiles por defecto cuando el proyecto no tiene grupo desarrollador. */
const EQUIPO_BASE: { persona: string; perfil: string; rol: RolEnProyecto; horas: number; tarifa: number }[] = [
  { persona: 'Cesar Huerfano Herrera', perfil: 'Lider de proyecto', rol: 'Lider de proyecto', horas: 60, tarifa: 90_000 },
  { persona: 'Julian Rodriguez Artunduaga', perfil: 'Gestor de proyecto', rol: 'Gestor de proyecto', horas: 50, tarifa: 60_000 },
  { persona: 'Adriana Ardila Sierra', perfil: 'Metodologa', rol: 'Metodologo', horas: 100, tarifa: 70_000 },
  { persona: 'Grey Ceballos Garcia', perfil: 'Economista de la salud', rol: 'Coordinador tecnico', horas: 80, tarifa: 82_000 },
  { persona: 'Laura Herrera Fajardo', perfil: 'Epidemiologa', rol: 'Analista', horas: 120, tarifa: 58_000 },
  { persona: 'Valentina Rueda Ospina', perfil: 'Especialista en informacion', rol: 'Apoyo tecnico', horas: 80, tarifa: 50_000 },
  { persona: 'Mateo Salcedo Rios', perfil: 'Analista junior', rol: 'Analista', horas: 140, tarifa: 38_000 },
]

/**
 * Llena con datos de prueba el grupo desarrollador de un proyecto: designa
 * personas del directorio en los perfiles vacios (o crea un equipo base),
 * reparte responsables, simula avance en lo ya iniciado y regenera los
 * reportes de seguimiento y las calificaciones del lider. Solo reemplaza el
 * seguimiento y las calificaciones de ESTE proyecto.
 */
export async function cargarDemoEquipoProyecto(proyectoId: string): Promise<ResultadoDemoEquipo> {
  const ad = await obtenerAdaptador()
  const hoy = hoyISO()

  // Directorio de personal: se agregan los que falten.
  const existentes = new Set((await ad.listar<Persona & DocumentoBase>(rutas.personal())).map((p) => p.id))
  const faltantes: Persona[] = PERSONAL_DEMO.filter((p) => !existentes.has(p.id)).map((p) => ({
    ...meta(),
    id: p.id,
    nombre: p.nombre,
    cargo: p.cargo,
    vinculacion: p.vinculacion,
    color: p.color,
    activo: true,
  }))
  if (faltantes.length) await ad.guardarLote(rutas.personal(), faltantes as unknown as DocumentoBase[])

  // Grupo desarrollador.
  let equipo = (await ad.listar<MiembroEquipo & DocumentoBase>(rutas.equipo(proyectoId))).filter((m) => !m.eliminado)
  if (equipo.length === 0) {
    equipo = EQUIPO_BASE.map((it, i) => {
      const per = personaDemo(it.persona)
      return {
        ...meta(),
        id: `${proyectoId}-demo-eq${i + 1}`,
        proyectoId,
        perfil: it.perfil,
        nombre: per.nombre,
        porDesignar: false,
        usuarioUid: null,
        dedicacionHorasMes: it.horas,
        mesesVinculacion: 8,
        estadoVinculacion: per.vinculacion,
        costoHora: it.tarifa,
        rolProyecto: it.rol,
        personaId: per.id,
        cargoInstitucional: per.cargo,
      } as MiembroEquipo & DocumentoBase
    })
  } else {
    const usados = new Set(equipo.map((m) => m.personaId).filter(Boolean))
    const libres = PERSONAL_DEMO.filter((p) => !usados.has(p.id))
    let k = 0
    const hayLider = equipo.some((m) => m.rolProyecto === 'Lider de proyecto')
    equipo = equipo.map((m, i) => {
      const conLider = !hayLider && i === 0 ? { rolProyecto: 'Lider de proyecto' as RolEnProyecto } : {}
      if (!m.porDesignar && m.nombre) {
        return { ...m, rolProyecto: m.rolProyecto ?? 'Analista', dedicacionHorasMes: m.dedicacionHorasMes || 80, ...conLider }
      }
      const per = libres[k++ % libres.length]
      return {
        ...m,
        nombre: per.nombre,
        porDesignar: false,
        personaId: per.id,
        cargoInstitucional: per.cargo,
        estadoVinculacion: per.vinculacion,
        rolProyecto: m.rolProyecto ?? 'Analista',
        dedicacionHorasMes: m.dedicacionHorasMes || 80,
        ...conLider,
      }
    })
  }
  await ad.guardarLote(rutas.equipo(proyectoId), equipo)
  const lider = equipo.find((m) => m.rolProyecto === 'Lider de proyecto') ?? equipo[0]
  const ejecutores = equipo.filter((m) => m.id !== lider.id)
  const porId = new Map(equipo.map((m) => [m.id, m]))

  // Actividades: responsables validos y avance coherente con el tiempo transcurrido.
  const rnd = aleatorio(proyectoId.length * 31 + 7)
  const acts = (await ad.listar<Actividad & DocumentoBase>(rutas.actividades(proyectoId))).filter((a) => !a.eliminado)
  const actualizadas = acts.map((a, i) => {
    const resp = (a.responsableId && porId.get(a.responsableId)) || (ejecutores.length ? ejecutores[i % ejecutores.length] : lider)
    let avance = Number(a.avance) || 0
    if (avance === 0 && a.fechaInicio && a.fechaFin && a.fechaInicio <= hoy) {
      const total = Math.max(1, Date.parse(a.fechaFin) - Date.parse(a.fechaInicio))
      const transcurrido = Math.min(1, (Date.parse(hoy) - Date.parse(a.fechaInicio)) / total)
      avance = Math.max(5, Math.min(100, Math.round(transcurrido * 100 * (0.6 + rnd() * 0.5))))
      if (avance > 92) avance = 100
    }
    return { ...a, responsableId: resp.id, responsableNombre: resp.nombre, avance }
  })

  const seg = generarSeguimiento(proyectoId, actualizadas, equipo, proyectoId.length + 13)
  const cals = generarCalificaciones(proyectoId, seg.actividades, equipo, lider, seg.reportes, proyectoId.length + 3)
  await ad.guardarLote(rutas.actividades(proyectoId), seg.actividades as unknown as DocumentoBase[])
  await ad.vaciar(rutas.seguimiento(proyectoId))
  await ad.vaciar(rutas.calificaciones(proyectoId))
  await ad.guardarLote(rutas.seguimiento(proyectoId), seg.reportes as unknown as DocumentoBase[])
  await ad.guardarLote(rutas.calificaciones(proyectoId), cals as unknown as DocumentoBase[])

  const p = await ad.obtener<Proyecto & DocumentoBase>(rutas.proyectos(), proyectoId)
  if (p) await ad.guardar(rutas.proyectos(), { ...p, liderNombre: lider.nombre })

  return { personas: equipo.length, actividades: actualizadas.length, reportes: seg.reportes.length, calificaciones: cals.length }
}

/** Plantillas de tareas para la demo: frases genericas de trabajo tecnico. */
const TAREAS_DEMO = [
  ['Revision de insumos y antecedentes', 'Elaboracion del borrador', 'Revision con el lider y ajustes'],
  ['Definicion del protocolo de trabajo', 'Ejecucion y registro de resultados', 'Control de calidad del entregable'],
  ['Recoleccion de informacion', 'Analisis y sintesis', 'Redaccion del documento de soporte'],
]

/** Tres tareas cuyo promedio es exactamente el avance de la actividad (se llenan en orden). */
function tareasDemo(a: Actividad, m: MiembroEquipo, semilla: number) {
  const nombres = TAREAS_DEMO[semilla % TAREAS_DEMO.length]
  let resto = Math.max(0, Math.min(300, Math.round(a.avance) * 3))
  // Las tareas parten la ventana de la actividad en tercios consecutivos.
  const ini = a.fechaInicio!
  const dias = Math.max(0, Math.round((Date.parse(a.fechaFin!) - Date.parse(ini)) / 864e5))
  const corte = (k: number) => sumarDias(ini, Math.round((dias * k) / 3))
  return nombres.map((descripcion, i) => {
    const v = Math.min(100, resto)
    resto -= v
    return {
      id: `${a.id}-t${i + 1}`,
      descripcion,
      avance: v,
      fechaInicio: corte(i),
      fechaFin: i === 2 ? a.fechaFin : corte(i + 1),
      asignadoAId: m.id,
      asignadoANombre: m.nombre,
      asignadaPor: m.nombre,
    }
  })
}

/** Palabras que, en la demo, convierten una actividad en entregable y su tipo. */
const ENTREGABLES_DEMO: [RegExp, Actividad['tipoEntregable']][] = [
  [/informe|documento|reporte/i, 'Informe'],
  [/perfiles|guia|version|recomendaciones|protocolo/i, 'Entregable'],
  [/base de datos|extraccion/i, 'Base de datos'],
  [/socializacion|presentacion/i, 'Presentacion'],
]

/** Marca como entregable las actividades que producen un documento, con su rubrica del catalogo. */
function marcarEntregableDemo(a: Actividad): Actividad {
  if (a.esEntregable) return a
  const hit = ENTREGABLES_DEMO.find(([re]) => re.test(a.nombre) || re.test(a.entregable ?? ''))
  if (!hit) return a
  const tipo = hit[1]!
  const base = LISTAS_CHEQUEO_POR_DEFECTO.find((l) => l.tipo === tipo) ?? LISTAS_CHEQUEO_POR_DEFECTO[0]
  return {
    ...a,
    esEntregable: true,
    tipoEntregable: tipo,
    entregable: a.entregable || a.nombre,
    rubrica: [
      ...base.items.map((it, i) => ({ id: `${a.id}-rb${i + 1}`, texto: it.texto, obligatorio: it.obligatorio, ayuda: it.ayuda })),
      { id: `${a.id}-rbx`, texto: `Cumple el alcance especifico de: ${a.nombre}`, obligatorio: true },
    ],
  }
}
