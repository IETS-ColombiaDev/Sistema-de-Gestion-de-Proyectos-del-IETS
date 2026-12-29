/**
 * Modelo de datos de HIGEP Web.
 * Corresponde a la seccion 4 del backlog tecnologico.
 * Convencion: las fechas se persisten como ISO 'YYYY-MM-DD' (sin hora, sin zona)
 * para que la fecha de corte sea estable entre husos horarios.
 */

export type ISODate = string // 'YYYY-MM-DD'
export type ISODateTime = string // ISO 8601 completo

// ---------------------------------------------------------------------------
// Roles y usuarios (seccion 6)
// ---------------------------------------------------------------------------

export const ROLES = [
  'administrador',
  'lider',
  'gestor',
  'miembro',
  'directivo',
  'auditor',
] as const
export type Rol = (typeof ROLES)[number]

export interface Usuario {
  uid: string
  correo: string
  nombre: string
  rolGlobal: Rol
  /** Rol por proyecto; prevalece sobre el global dentro de ese proyecto. */
  rolesPorProyecto?: Record<string, Rol>
  activo: boolean
  fotoUrl?: string
  creadoEn: ISODateTime
  ultimoAcceso?: ISODateTime
}

// ---------------------------------------------------------------------------
// Listas controladas (seccion 4.2)
// ---------------------------------------------------------------------------

export const ESTADOS_ACTIVIDAD = ['Pendiente', 'En curso', 'Completa', 'Retrasada'] as const
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number] | ''

export const ESTADOS_HITO = [
  'Pendiente',
  'En curso',
  'Cumplido',
  'Cumplido con retraso',
  'No cumplido',
] as const
export type EstadoHito = (typeof ESTADOS_HITO)[number]

export const ESTADOS_RIESGO = ['Identificado', 'En mitigacion', 'Materializado', 'Cerrado'] as const
export type EstadoRiesgo = (typeof ESTADOS_RIESGO)[number]

export const NIVELES_RIESGO = ['Bajo', 'Medio', 'Alto', 'Critico'] as const
export type NivelRiesgo = (typeof NIVELES_RIESGO)[number]

export const DISPONIBILIDAD_RECURSO = [
  'Por gestionar',
  'Disponible',
  'Reservado',
  'No disponible',
] as const
export type DisponibilidadRecurso = (typeof DISPONIBILIDAD_RECURSO)[number]

export const ESTADOS_INDICADOR = ['Cumple', 'Atencion', 'Critico', 'Sin datos'] as const
export type EstadoIndicador = (typeof ESTADOS_INDICADOR)[number]

export const ROLES_RACI = ['R', 'A', 'C', 'I'] as const
export type LetraRaci = (typeof ROLES_RACI)[number]

/**
 * Tipo de vinculacion de la persona con la entidad.
 *
 * Antes esta lista describia la ETAPA de contratacion (contactado, confirmado,
 * contratado). Eso respondia "en que punto va el tramite", que es una pregunta
 * de gestion humana y no de gestion del proyecto. Lo que el proyecto necesita
 * saber es de que tipo es el vinculo, porque determina disponibilidad, costo y
 * a quien se le puede asignar responsabilidad formal.
 *
 * "Por definir" no es un tipo de vinculo sino su ausencia: acompana a los
 * perfiles todavia sin persona designada (`porDesignar`).
 */
export const ESTADOS_VINCULACION = ['Planta', 'Contratista', 'Por definir'] as const
export type EstadoVinculacion = (typeof ESTADOS_VINCULACION)[number]

export const TIPOS_RECURSO = ['Humano', 'Tecnologico', 'Informacion', 'Logistico'] as const
export type TipoRecurso = (typeof TIPOS_RECURSO)[number]

export const CATEGORIAS_INDICADOR = [
  'Eficacia',
  'Eficiencia',
  'Calidad',
  'Efectividad',
  'Gestion',
  'Riesgo',
] as const
export type CategoriaIndicador = (typeof CATEGORIAS_INDICADOR)[number]

export const SENTIDOS_INDICADOR = ['Mayor es mejor', 'Menor es mejor'] as const
export type SentidoIndicador = (typeof SENTIDOS_INDICADOR)[number]

export const TIPOS_CAMBIO = [
  'Actividad',
  'Hito',
  'Riesgo',
  'Recurso',
  'Entrega',
  'Decision',
  'Otro',
] as const
export type TipoCambio = (typeof TIPOS_CAMBIO)[number]

export const CATEGORIAS_RIESGO = [
  'Tecnico',
  'Cronograma',
  'Presupuestal',
  'Talento humano',
  'Externo',
  'Normativo',
  'Calidad',
  'Operativo',
] as const
export type CategoriaRiesgo = string

export const ESTADOS_PROYECTO = ['borrador', 'activo', 'cerrado'] as const
export type EstadoProyecto = (typeof ESTADOS_PROYECTO)[number]

/** Modo del motor de calculo — EP-30 / Anexo C. */
export const MODOS_CALCULO = ['saneado', 'compatibilidad'] as const
export type ModoCalculo = (typeof MODOS_CALCULO)[number]

// ---------------------------------------------------------------------------
// Base comun: soft delete (ADR-09) + auditoria
// ---------------------------------------------------------------------------

export interface EntidadBase {
  id: string
  creadoEn: ISODateTime
  creadoPor: string
  actualizadoEn: ISODateTime
  actualizadoPor: string
  /** ADR-09: soft delete. Todas las consultas filtran por eliminado !== true. */
  eliminado?: boolean
  eliminadoEn?: ISODateTime
  eliminadoPor?: string
}

// ---------------------------------------------------------------------------
// Proyecto (Ficha) — EP-07
// ---------------------------------------------------------------------------

export interface ObjetivoEspecifico {
  id: string
  orden: number
  texto: string
  indicadorVerificable?: string
}

export interface ProductoComprometido {
  id: string
  orden: number
  nombre: string
  descripcion?: string
}

export interface Fase {
  id: string
  orden: number
  nombre: string
  activa: boolean
}

export interface Proyecto extends EntidadBase {
  codigo: string
  nombre: string
  tecnologiaObjeto: string
  alcance: string
  objetivoGeneral: string
  objetivosEspecificos: ObjetivoEspecifico[]
  marcoMetodologico: string
  productosComprometidos: ProductoComprometido[]
  entidadEjecutora: string
  financiador: string
  liderUid: string | null
  liderNombre: string
  fechaInicio: ISODate
  fechaEntregaFinal: ISODate
  /** RN-26 / D-04: fecha de corte UNICA del proyecto. No existe duplicado en catalogos. */
  fechaCorte: ISODate
  estado: EstadoProyecto
  /** Lista unica de fases del proyecto (RN-09 / D-08). El tablero la consume, no la reescribe. */
  fases: Fase[]
  modoCalculo: ModoCalculo
  /** Marca de ultimo recalculo de indicadores (HG-138). */
  recalculadoEn?: ISODateTime
  recalculoPendiente?: boolean
  /** Miembros con acceso: uid -> rol dentro del proyecto. */
  accesos: Record<string, Rol>
  presupuestoTotal?: number
  moneda: string
  notas?: string
}

// ---------------------------------------------------------------------------
// Equipo — EP-08
// ---------------------------------------------------------------------------

export interface MiembroEquipo extends EntidadBase {
  proyectoId: string
  perfil: string
  nombre: string
  /** HG-052: perfil sin nombre asignado. */
  porDesignar: boolean
  /** HG-051: vinculacion a usuario institucional por seleccion, no texto libre. */
  usuarioUid: string | null
  correo?: string
  /** RN-20 / D-10: unidad unica decidida en Fase 0 = horas/mes. */
  dedicacionHorasMes: number
  mesesVinculacion: number
  estadoVinculacion: EstadoVinculacion
  costoHora?: number
  observaciones?: string
  /** Cargo dentro del proyecto. Solo un integrante puede ser 'Lider de proyecto'. */
  rolProyecto?: RolEnProyecto
  /** Persona del directorio de personal, cuando la asignacion se hizo desde alli. */
  personaId?: string | null
  /** Cargo institucional de la persona (informativo). */
  cargoInstitucional?: string
}

// ---------------------------------------------------------------------------
// Cronograma — EP-09
// ---------------------------------------------------------------------------

export interface Actividad extends EntidadBase {
  proyectoId: string
  /** Numero estable; no cambia al reordenar (HG-063). */
  numero: number
  orden: number
  faseId: string
  nombre: string
  entregable?: string
  responsableId: string | null
  responsableNombre: string
  apoyoIds: string[]
  fechaInicio: ISODate | null
  fechaFin: ISODate | null
  /** 0..100 (RN-27, validado). */
  avance: number
  /** HG-064: predecesoras declaradas. */
  predecesoras: string[]
  observaciones?: string
  /** Ultimo estado reportado por el responsable en el seguimiento. */
  estadoTrabajo?: EstadoTrabajo
  ultimoReporteEn?: ISODateTime
  ultimoReporteNota?: string
  /** Tareas que componen la actividad, reportadas por el responsable. Su promedio es el avance. */
  tareas?: TareaActividad[]
  /** La actividad produce un entregable que se evalua con una rubrica propia. */
  esEntregable?: boolean
  tipoEntregable?: TipoEntrega
  /** Criterios con los que se evaluara ESTE entregable (parten del catalogo del tipo). */
  rubrica?: ItemChequeo[]
}

/** Tarea concreta dentro de una actividad, con su propio porcentaje de avance. */
export interface TareaActividad {
  id: string
  descripcion: string
  /** 0..100 */
  avance: number
  /** Ventana de la tarea: siempre dentro de las fechas de la actividad. */
  fechaInicio?: ISODate | null
  fechaFin?: ISODate | null
  /** Integrante del equipo que ejecuta la tarea (por defecto, el responsable de la actividad). */
  asignadoAId?: string | null
  asignadoANombre?: string
  /** Quien asigno la tarea: el lider o el propio integrante. */
  asignadaPor?: string
}

/** Resultado del motor sobre una actividad. Nunca editable (principio 2). */
export interface ActividadCalculada extends Actividad {
  vacia: boolean
  duracion: number
  duracionCalendario: number
  estado: EstadoActividad
  razonEstado: string
  avanceEsperado: number
  desviacion: number
  holgura: number | null
  esCritica: boolean
}

// ---------------------------------------------------------------------------
// Hitos — EP-11
// ---------------------------------------------------------------------------

export interface Hito extends EntidadBase {
  proyectoId: string
  orden: number
  descripcion: string
  criterioCumplimiento: string
  fechaProgramada: ISODate | null
  fechaReal: ISODate | null
  estado: EstadoHito
  /** HG-074: hito que habilita actividades posteriores. */
  condicionante: boolean
  actividadesIds: string[]
  responsableId?: string | null
  responsableNombre?: string
  evidencias: Adjunto[]
  observaciones?: string
}

export interface HitoCalculado extends Hito {
  cumplido: boolean
  desviacionDias: number | null
  vencido: boolean
  diasParaVencer: number | null
  enRutaCritica: boolean
}

export interface Adjunto {
  id: string
  nombre: string
  tipoMime: string
  tamanoBytes: number
  url: string
  subidoPor: string
  subidoEn: ISODateTime
}

// ---------------------------------------------------------------------------
// RACI — EP-12
// ---------------------------------------------------------------------------

export interface AsignacionRaci extends EntidadBase {
  proyectoId: string
  actividadId: string
  miembroId: string
  letra: LetraRaci
}

export interface IntegridadRaci {
  actividadId: string
  actividadNombre: string
  conteoA: number
  conteoR: number
  conforme: boolean
  problema: string
}

// ---------------------------------------------------------------------------
// Riesgos — EP-13
// ---------------------------------------------------------------------------

export interface Riesgo extends EntidadBase {
  proyectoId: string
  codigo: string
  categoria: CategoriaRiesgo
  descripcion: string
  /** Enteros 1..5 validados (RN-12). */
  probabilidad: number | null
  impacto: number | null
  planRespuesta: string
  responsableId?: string | null
  responsableNombre: string
  estado: EstadoRiesgo
  fechaIdentificacion: ISODate
  /** HG-089: historial de valoracion. */
  historial: ValoracionRiesgo[]
  observaciones?: string
}

export interface ValoracionRiesgo {
  fecha: ISODateTime
  probabilidad: number | null
  impacto: number | null
  estado: EstadoRiesgo
  usuario: string
}

export interface RiesgoCalculado extends Riesgo {
  severidad: number | null
  nivel: NivelRiesgo | null
  incompleto: boolean
}

// ---------------------------------------------------------------------------
// Recursos — EP-14
// ---------------------------------------------------------------------------

export interface Recurso extends EntidadBase {
  proyectoId: string
  tipo: TipoRecurso
  descripcion: string
  cantidad: string
  fasesIds: string[]
  disponibilidad: DisponibilidadRecurso
  responsableNombre?: string
  observaciones?: string
}

// ---------------------------------------------------------------------------
// Productos — EP-15
// ---------------------------------------------------------------------------

export interface Producto extends EntidadBase {
  proyectoId: string
  entregable: string
  productoComprometidoId?: string | null
  hitoId?: string | null
  actividadesIds: string[]
  fechaEntrega: ISODate | null
  fechaEvaluacion: ISODate | null
  /** RN-23 / D-15: booleanos, no texto libre. */
  evaluado: boolean
  conforme: boolean
  observaciones?: string
  responsableNombre: string
  evidencias: Adjunto[]
}

// ---------------------------------------------------------------------------
// Satisfaccion — EP-16
// ---------------------------------------------------------------------------

export interface MedicionSatisfaccion extends EntidadBase {
  proyectoId: string
  periodo: string // 'YYYY-MM'
  grupo: string
  encuestados: number
  satisfechos: number
  instrumento: string
  responsableNombre: string
  observaciones?: string
}

// ---------------------------------------------------------------------------
// Presupuesto — EP-17
// ---------------------------------------------------------------------------

export interface RegistroPresupuestal extends EntidadBase {
  proyectoId: string
  periodo: string // 'YYYY-MM'
  rubro: string
  /** HG-108: fuente financiera obligatoria. */
  fuente: string
  programado: number
  ejecutado: number
  observaciones?: string
  responsableNombre: string
}

// ---------------------------------------------------------------------------
// Indicadores — EP-18
// ---------------------------------------------------------------------------

export interface DefinicionIndicador {
  codigo: string
  nombre: string
  categoria: CategoriaIndicador
  objetivo: string
  formulaDescripcion: string
  /** Clave de la funcion de calculo registrada en el motor. */
  formulaClave: string
  fuente: string
  frecuencia: string
  responsable: string
  automatizacion: 'Automatico' | 'Semiautomatico' | 'Manual'
  meta: number
  /** Formato de presentacion. */
  unidad: 'porcentaje' | 'numero'
  sentido: SentidoIndicador
  /** RN-24: factor de tolerancia para "Atencion" (mayor es mejor). Por defecto 0.9. */
  factorAtencionMayor: number
  /** RN-25: factor de tolerancia para "Atencion" (menor es mejor). Por defecto 2. */
  factorAtencionMenor: number
  activo: boolean
}

export interface ResultadoIndicador {
  codigo: string
  valor: number | null
  estado: EstadoIndicador
  /** HG-114: explicacion del insumo faltante cuando valor es null. */
  motivoSinDatos?: string
  numerador?: number
  denominador?: number
  detalle: string
  calculadoEn: ISODateTime
  fechaCorte: ISODate
}

/** HG-115: instantanea por fecha de corte. */
export interface Snapshot {
  id: string // fechaCorte
  proyectoId: string
  fechaCorte: ISODate
  creadoEn: ISODateTime
  creadoPor: string
  indicadores: ResultadoIndicador[]
  avancePonderado: number
  avanceEsperado: number
  avanceSimple: number
  desviacion: number
  actividadesPorEstado: Record<string, number>
  riesgosPorNivel: Record<string, number>
}


// ---------------------------------------------------------------------------
// Entregas y evaluacion de calidad
// ---------------------------------------------------------------------------

/**
 * Que clase de producto se esta entregando.
 *
 * Determina la lista de chequeo con la que se evalua: a una encuesta se le
 * revisan cosas distintas que a un informe, y usar una sola lista para todo
 * obliga a marcar "no aplica" en la mitad de los items, que es como no
 * evaluar.
 */
export const TIPOS_ENTREGA = [
  'Entregable',
  'Informe',
  'Encuesta',
  'Base de datos',
  'Presentacion',
  'Otro',
] as const
export type TipoEntrega = (typeof TIPOS_ENTREGA)[number]

export const ESTADOS_ENTREGA = [
  'Entregada',
  'En evaluacion',
  'Aprobada',
  'Aprobada con observaciones',
  'Devuelta',
] as const
export type EstadoEntrega = (typeof ESTADOS_ENTREGA)[number]

export interface ItemChequeo {
  id: string
  texto: string
  /** Un item obligatorio incumplido impide aprobar sin observaciones. */
  obligatorio: boolean
  ayuda?: string
}

/** Lista de chequeo por tipo de entrega. Vive en catalogos (ADR-07). */
export interface ListaChequeo extends EntidadBase {
  tipo: TipoEntrega
  nombre: string
  items: ItemChequeo[]
  activa: boolean
}

export interface ResultadoItem {
  itemId: string
  /** null = todavia sin revisar. No es lo mismo que incumplir. */
  cumple: boolean | null
  observacion?: string
}

export interface EvaluacionEntrega {
  evaluadaPor: string
  evaluadaPorNombre: string
  evaluadaEn: ISODateTime
  listaId: string
  resultados: ResultadoItem[]
  /**
   * 0..100. CALCULADO a partir de la lista (ADR-03): no existe ruta para
   * escribirlo a mano, ni en la interfaz ni en las reglas de seguridad. Una
   * calificacion que se puede teclear deja de medir la lista de chequeo.
   */
  puntaje: number
  veredicto: Extract<EstadoEntrega, 'Aprobada' | 'Aprobada con observaciones' | 'Devuelta'>
  comentario: string
}

/**
 * Una entrega del miembro del equipo, con su evaluacion.
 *
 * El archivo NO se copia al sistema: se guarda el enlace al repositorio
 * institucional (OneDrive / SharePoint). Copiarlo crearia una segunda version
 * de la verdad y un problema de custodia —cual de las dos es la buena— que el
 * sistema no puede resolver.
 *
 * Una entrega devuelta no se edita: se entrega una version nueva. El historial
 * de versiones es lo que permite ver si el entregable mejoro tras la
 * observacion, y reescribir la anterior borraria justamente esa evidencia.
 */
export interface Entrega extends EntidadBase {
  proyectoId: string
  actividadId: string | null
  productoId: string | null
  tipo: TipoEntrega
  titulo: string
  /** Enlace al repositorio institucional. */
  enlace: string
  entregadoPor: string
  entregadoPorNombre: string
  fechaEntrega: ISODate
  version: number
  /** Id de la entrega que esta reemplaza, si es una nueva version. */
  reemplazaA: string | null
  estado: EstadoEntrega
  notaDelAutor?: string
  evaluacion: EvaluacionEntrega | null
}

// ---------------------------------------------------------------------------
// Auditoria — EP-20 (append-only, ADR-06)
// ---------------------------------------------------------------------------

export interface EventoAuditoria {
  id: string
  proyectoId: string | null
  fechaHora: ISODateTime
  usuarioUid: string
  usuarioNombre: string
  accion: 'crear' | 'actualizar' | 'eliminar' | 'restaurar' | 'calcular' | 'importar' | 'exportar' | 'acceso'
  tipoCambio: TipoCambio
  entidad: string
  entidadId: string
  entidadEtiqueta: string
  campo: string | null
  valorAnterior: string | null
  valorNuevo: string | null
  /** HG-126: justificacion obligatoria en cambios sensibles. */
  comentario?: string
}

// ---------------------------------------------------------------------------
// Catalogos globales — EP-06
// ---------------------------------------------------------------------------

export interface ListaControlada {
  id: string
  nombre: string
  descripcion: string
  editable: boolean
  valores: ValorLista[]
}

export interface ValorLista {
  valor: string
  activo: boolean
  orden: number
}

export interface Parametros {
  /** RN-10 / D-03: ventana de alertas de entrega proxima, en dias. */
  ventanaAlertaDias: number
  /** RN-06 / D-03: umbrales de desviacion del avance, en puntos porcentuales. */
  umbralAtencion: number
  umbralPrecaucion: number
  /** HG-039: dias no laborables que alimentan el calculo de dias habiles. */
  festivos: ISODate[]
  /** Politica de retencion de auditoria (HG-130), en meses. */
  retencionAuditoriaMeses: number
  /** Tamano maximo de adjunto en MB. */
  maxAdjuntoMB: number
  tiposAdjuntoPermitidos: string[]
  actualizadoEn: ISODateTime
  actualizadoPor: string
}

// ---------------------------------------------------------------------------
// Alertas — HG-123 centro de alertas unificado
// ---------------------------------------------------------------------------

export type SeveridadAlerta = 'critica' | 'alta' | 'media' | 'informativa'

export interface Alerta {
  id: string
  severidad: SeveridadAlerta
  titulo: string
  mensaje: string
  modulo: string
  ruta: string
  regla: string
}

// ---------------------------------------------------------------------------
// Agregado del proyecto: todo lo necesario para calcular
// ---------------------------------------------------------------------------

export interface DatosProyecto {
  proyecto: Proyecto
  equipo: MiembroEquipo[]
  actividades: Actividad[]
  hitos: Hito[]
  raci: AsignacionRaci[]
  riesgos: Riesgo[]
  recursos: Recurso[]
  productos: Producto[]
  satisfaccion: MedicionSatisfaccion[]
  presupuesto: RegistroPresupuestal[]
  entregas: Entrega[]
  /** Reportes de seguimiento del equipo (opcional para no romper agregados existentes). */
  seguimiento?: ReporteSeguimiento[]
  calificaciones?: Calificacion[]
}

// ---------------------------------------------------------------------------
// Personal, roles en el proyecto, seguimiento y desempeno
// ---------------------------------------------------------------------------

/**
 * Cargo que una persona ocupa DENTRO de un proyecto. Es distinto del perfil
 * tecnico (que describe lo que sabe hacer) y del rol de acceso al sistema
 * (que decide lo que puede editar): responde "quien manda, quien coordina y
 * quien ejecuta" en este proyecto concreto.
 */
export const ROLES_EN_PROYECTO = [
  'Lider de proyecto',
  'Coordinador tecnico',
  'Gestor de proyecto',
  'Metodologo',
  'Analista',
  'Apoyo tecnico',
  'Apoyo administrativo',
  'Asesor externo',
] as const
export type RolEnProyecto = (typeof ROLES_EN_PROYECTO)[number]

/**
 * Directorio de personal disponible para asignar a proyectos. Solo lo que la
 * gestion del proyecto necesita: nombre, cargo institucional y tipo de
 * vinculacion. No es un sistema de talento humano.
 */
export interface Persona extends EntidadBase {
  nombre: string
  cargo: string
  vinculacion: Exclude<EstadoVinculacion, 'Por definir'>
  correo?: string
  /** Color del avatar; se asigna al crear para que la persona se reconozca en todas las vistas. */
  color: string
  activo: boolean
}

/**
 * Lo que la persona reporta sobre su tarea. "Aplazada" y "Reformulada" son
 * eventos con consecuencia: el primero mueve la fecha fin, el segundo cambia
 * el alcance. Ambos quedan contados en el desempeno de quien los reporta.
 */
export const TIPOS_REPORTE = [
  'Iniciada',
  'Avance',
  'Completada',
  'Aplazada',
  'Reformulada',
  'Bloqueada',
] as const
export type TipoReporte = (typeof TIPOS_REPORTE)[number]

/** Estado declarado por la persona; complementa (no reemplaza) el estado calculado por el motor. */
export const ESTADOS_TRABAJO = [
  'Sin iniciar',
  'En progreso',
  'Completada',
  'Aplazada',
  'Reformulada',
  'Bloqueada',
] as const
export type EstadoTrabajo = (typeof ESTADOS_TRABAJO)[number]

/**
 * Un reporte de seguimiento: la unidad del tiempo real. Cada reporte alimenta
 * la actividad (avance, fecha, alcance) y queda como historia inmutable para
 * medir el desempeno.
 */
export interface ReporteSeguimiento extends EntidadBase {
  proyectoId: string
  actividadId: string
  actividadNombre: string
  miembroId: string
  miembroNombre: string
  tipo: TipoReporte
  fecha: ISODateTime
  avanceAnterior: number
  avanceNuevo: number
  fechaFinAnterior?: ISODate | null
  fechaFinNueva?: ISODate | null
  nombreAnterior?: string
  nombreNuevo?: string
  nota: string
  /** Tareas de la actividad tal como quedaron con este reporte. */
  tareas?: TareaActividad[]
  /** Aplazar o reformular es no conformidad frente a lo planificado (ISO 9001:2015 §10.2). */
  noConformidad?: {
    clausulas: string
    accionCorrectiva: string
    penalizacion: number
    /** Abierta hasta que el lider, el gestor o el administrador la trata. */
    estado?: EstadoNoConformidad
    tratamiento?: TratamientoNoConformidad
  }
  /** Quien registro el reporte, cuando no fue la misma persona (p. ej. el lider). */
  registradoPor?: string
}

export type EstadoNoConformidad = 'Abierta' | 'Justificada' | 'Oportunidad de mejora'

export interface TratamientoNoConformidad {
  tipo: Exclude<EstadoNoConformidad, 'Abierta'>
  /** Justificacion de la causa o descripcion de la oportunidad de mejora. */
  texto: string
  tratadoPor: string
  tratadoEn: ISODateTime
}

/** Dimensiones de calificacion, con los pesos del instrumento de evaluacion institucional. */
export const DIMENSIONES_CALIFICACION = [
  { clave: 'cumplimiento', etiqueta: 'Cumplimiento', peso: 25 },
  { clave: 'calidad', etiqueta: 'Calidad', peso: 25 },
  { clave: 'puntualidad', etiqueta: 'Puntualidad', peso: 20 },
  { clave: 'colaboracion', etiqueta: 'Colaboracion', peso: 15 },
  { clave: 'iniciativa', etiqueta: 'Iniciativa', peso: 15 },
] as const
export type DimensionCalificacion = (typeof DIMENSIONES_CALIFICACION)[number]['clave']

/** Calificacion que el lider da a un integrante, sobre una actividad o sobre el periodo. */
export interface Calificacion extends EntidadBase {
  proyectoId: string
  miembroId: string
  miembroNombre: string
  /** null = calificacion general del periodo, no de una actividad. */
  actividadId: string | null
  actividadNombre?: string
  evaluadorId: string
  evaluadorNombre: string
  fecha: ISODate
  puntajes: Record<DimensionCalificacion, number>
  /** 0..100, calculado con los pesos de DIMENSIONES_CALIFICACION. */
  puntaje: number
  comentario: string
  autoCalculada: boolean
}
