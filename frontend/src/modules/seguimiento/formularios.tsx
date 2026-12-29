/**
 * Formularios del seguimiento del equipo, en pasos:
 *  - Reportar: ¿que actividad? → ¿que paso? → detalle.
 *  - Calificar: ¿a quien? → ¿sobre que? → valoracion en 5 niveles.
 *
 * Cada paso muestra lo necesario para decidir (avance, responsable, fecha) en
 * lugar de una lista desplegable de textos largos.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import Button from '@/components/Button'
import Modal from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { ListaSeleccion, Opciones, Seccion, type Opcion } from '@/components/ui/Guiado'
import { useToast } from '@/components/Toast'
import { formatearFecha, hoyISO } from '@/domain/fechas'
import { autoCalificar, COLOR_REPORTE, COLOR_SEMAFORO, puntajeCalificacion, semaforo } from '@/domain/desempeno'
import {
  DIMENSIONES_CALIFICACION,
  type ActividadCalculada,
  type DimensionCalificacion,
  type MiembroEquipo,
  type ReporteSeguimiento,
  type TareaActividad,
  type TipoReporte,
} from '@/domain/types'
import {
  avanceDesdeTareas,
  guardarCalificacion,
  registrarReporte,
  TIPOS_CON_TAREAS,
  validarReporte,
} from '@/data/seguimiento'
import { nuevoId } from '@/data/adapter'
import { Avatar, BadgeTipo, Puntaje } from './comunes'
import Alert from '@/components/Alert'
import { CLAUSULAS_ISO, DISCLAIMER_ISO, generaNoConformidad, PENALIZACION_POR_NC } from '@/domain/calidad'

// ---------------------------------------------------------------------------
// Reporte de seguimiento
// ---------------------------------------------------------------------------

const TIPOS: Opcion<TipoReporte>[] = [
  { valor: 'Avance', etiqueta: 'Avance', descripcion: 'Actualizo el porcentaje', color: COLOR_REPORTE.Avance.fg },
  { valor: 'Completada', etiqueta: 'Terminada', descripcion: 'Queda al 100 %', color: COLOR_REPORTE.Completada.fg },
  { valor: 'Iniciada', etiqueta: 'Iniciada', descripcion: 'Empece a trabajar en ella', color: COLOR_REPORTE.Iniciada.fg },
  { valor: 'Aplazada', etiqueta: 'Aplazada', descripcion: 'Necesito mover la fecha fin', color: COLOR_REPORTE.Aplazada.fg },
  { valor: 'Reformulada', etiqueta: 'Reformulada', descripcion: 'Cambio el alcance', color: COLOR_REPORTE.Reformulada.fg },
  { valor: 'Bloqueada', etiqueta: 'Bloqueada', descripcion: 'No puedo avanzar', color: COLOR_REPORTE.Bloqueada.fg },
]

const BOTON_TIPO: Record<TipoReporte, string> = {
  Avance: 'Registrar avance',
  Completada: 'Marcar como terminada',
  Iniciada: 'Registrar inicio',
  Aplazada: 'Registrar aplazamiento',
  Reformulada: 'Registrar reformulacion',
  Bloqueada: 'Reportar bloqueo',
}

const estadoDe = (a: ActividadCalculada) =>
  a.avance >= 100 ? 'Completada' : (a.estadoTrabajo ?? (a.avance > 0 ? 'En progreso' : 'Sin iniciar'))

export function ModalReporte({
  abierto,
  onCerrar,
  onGuardado,
  actividades,
  equipo,
  miembroInicial,
  actividadInicial,
  soloMiembroId,
  registradoPor,
}: {
  abierto: boolean
  onCerrar: () => void
  onGuardado: () => void
  actividades: ActividadCalculada[]
  equipo: MiembroEquipo[]
  miembroInicial?: string
  actividadInicial?: string
  /** Si se indica, solo se puede reportar sobre las actividades de ese integrante. */
  soloMiembroId?: string | null
  registradoPor?: string
}) {
  const toast = useToast()
  const [persona, setPersona] = useState('')
  const [actividadId, setActividadId] = useState('')
  const [tipo, setTipo] = useState<TipoReporte>('Avance')
  const [avance, setAvance] = useState(0)
  const [fechaFinNueva, setFechaFinNueva] = useState('')
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [nota, setNota] = useState('')
  const [tareas, setTareas] = useState<TareaActividad[]>([])
  const [accionCorrectiva, setAccionCorrectiva] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  // El proyecto se refresca en tiempo real: la lista cambia de identidad con
  // cada reporte ajeno. El formulario se inicializa SOLO al abrirse o al elegir
  // otra actividad, para no borrar lo que se esta escribiendo.
  const actividadesRef = useRef(actividades)
  actividadesRef.current = actividades

  useEffect(() => {
    if (!abierto) return
    setPersona(soloMiembroId ?? miembroInicial ?? '')
    setActividadId(actividadInicial ?? '')
    setTipo('Avance')
    setNota('')
    setAccionCorrectiva('')
    setNombreNuevo('')
    setFechaFinNueva('')
    setErrores({})
  }, [abierto, miembroInicial, actividadInicial, soloMiembroId])

  useEffect(() => {
    const a = actividadesRef.current.find((x) => x.id === actividadId)
    if (a) {
      setAvance(a.avance)
      setNombreNuevo(a.nombre)
      setTareas(
        a.tareas?.length
          ? a.tareas.map((t) => ({
              ...t,
              fechaInicio: t.fechaInicio ?? a.fechaInicio,
              fechaFin: t.fechaFin ?? a.fechaFin,
              asignadoAId: t.asignadoAId ?? a.responsableId,
              asignadoANombre: t.asignadoANombre ?? a.responsableNombre,
            }))
          : [tareaNueva(a, a.responsableNombre, registradoPor, a.avance)],
      )
    }
  }, [actividadId])

  const actividad = actividades.find((a) => a.id === actividadId)
  const nombreDe = useMemo(() => new Map(equipo.map((m) => [m.id, m.nombre || m.perfil])), [equipo])
  const conPersona = equipo.filter((m) => !m.porDesignar && (!soloMiembroId || m.id === soloMiembroId))

  const items = actividades
    .filter((a) => !a.vacia && a.responsableId && (!persona || a.responsableId === persona))
    .sort(
      (a, b) =>
        (nombreDe.get(a.responsableId!) ?? '').localeCompare(nombreDe.get(b.responsableId!) ?? '') ||
        Number(a.avance >= 100) - Number(b.avance >= 100) ||
        a.numero - b.numero,
    )
    .map((a) => ({
      id: a.id,
      grupo: persona ? undefined : nombreDe.get(a.responsableId!),
      texto: `${a.numero} ${a.nombre} ${nombreDe.get(a.responsableId!) ?? ''}`,
      contenido: (
        <>
          <span className="hg-t-xs hg-t-ter" style={{ width: 22, textAlign: 'right' }}>
            {a.numero}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block' }}>{a.nombre}</span>
            <span className="hg-t-xs hg-t-ter">
              {a.avance} % · fin {formatearFecha(a.fechaFin)}
            </span>
          </span>
          <BadgeTipo tipo={estadoDe(a)} />
        </>
      ),
    }))

  const guardar = async () => {
    if (!actividad) {
      setErrores({ actividadId: 'Elija la actividad.' })
      return
    }
    const responsable = equipo.find((m) => m.id === actividad.responsableId)
    if (!responsable) {
      setErrores({ actividadId: 'La actividad no tiene responsable del equipo.' })
      return
    }
    const hayTareas = tareas.some((t) => t.descripcion.trim())
    const d = {
      tipo,
      avance: hayTareas ? avanceDesdeTareas(tareas) : avance,
      fechaFinNueva: fechaFinNueva || null,
      nombreNuevo,
      nota,
      tareas: TIPOS_CON_TAREAS.includes(tipo) || hayTareas ? tareas : undefined,
      accionCorrectiva,
    }
    const e = validarReporte(actividad, d)
    setErrores(e)
    if (Object.keys(e).length) return
    setGuardando(true)
    try {
      await registrarReporte(actividad, responsable, d, registradoPor)
      if (generaNoConformidad(tipo)) {
        toast.error(
          `No conformidad registrada (${tipo.toLowerCase()}): se alerto al lider, al gestor y al administrador, y se descuentan ${PENALIZACION_POR_NC} puntos del desempeno de ${responsable.nombre} mientras no se trate.`,
        )
      } else {
        toast.exito(`Reporte guardado (${tipo.toLowerCase()}). El cronograma ya lo refleja.`)
      }
      onGuardado()
      onCerrar()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const tareasObligatorias = TIPOS_CON_TAREAS.includes(tipo)
  const notaObligatoria = !tareasObligatorias
  const esNC = generaNoConformidad(tipo)

  return (
    <Modal
      abierto={abierto}
      titulo="Reportar seguimiento"
      subtitulo="Lo que reporte actualiza la actividad en el cronograma."
      onCerrar={onCerrar}
      pie={
        <>
          <Button variante="secondary" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button variante="primary" cargando={guardando} disabled={!actividad} onClick={() => void guardar()}>
            {BOTON_TIPO[tipo]}
          </Button>
        </>
      }
    >
      <div className="hg-form">
        <Seccion paso={1} titulo="¿Sobre que actividad?">
          {actividad ? (
            <div className="hg-elegido">
              <Avatar nombre={actividad.responsableNombre} id={actividad.responsableId ?? ''} tamano={30} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="hg-t-sm hg-t-bold">
                  {actividad.numero}. {actividad.nombre}
                </div>
                <div className="hg-t-xs hg-t-sec">
                  {actividad.responsableNombre} · {actividad.avance} % · esperado {actividad.avanceEsperado} % · fin{' '}
                  {formatearFecha(actividad.fechaFin)}
                </div>
              </div>
              <Button variante="ghost" tamano="sm" onClick={() => setActividadId('')}>
                Cambiar
              </Button>
            </div>
          ) : null}
          {actividad?.esEntregable && actividad.rubrica?.length ? (
            <details style={{ marginTop: 6 }} open>
              <summary className="hg-t-xs hg-t-bold" style={{ color: '#15803D', cursor: 'pointer' }}>
                ✔ Entregable{actividad.tipoEntregable ? ` (${actividad.tipoEntregable})` : ''}: se evaluara con{' '}
                {actividad.rubrica.length} criterio(s)
              </summary>
              <ul className="hg-t-xs hg-t-sec" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {actividad.rubrica.map((it) => (
                  <li key={it.id}>
                    {it.texto}
                    {it.obligatorio && <strong style={{ color: '#B91C1C' }}> · obligatorio</strong>}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {!actividad ? (
            <>
              {!soloMiembroId && conPersona.length > 1 && (
                <Opciones
                  etiquetaAria="Filtrar por persona"
                  valor={persona || '__todas'}
                  onCambio={(v) => setPersona(v === '__todas' ? '' : v)}
                  opciones={[
                    { valor: '__todas', etiqueta: 'Todas' },
                    ...conPersona.map((m) => ({ valor: m.id, etiqueta: (m.nombre || m.perfil).split(' ').slice(0, 2).join(' ') })),
                  ]}
                />
              )}
              <ListaSeleccion
                items={items}
                seleccionado={actividadId}
                onElegir={setActividadId}
                placeholder="Buscar actividad por nombre o numero…"
                vacio="Esta persona no tiene actividades asignadas."
              />
              {errores.actividadId && <span className="hg-campo__error">{errores.actividadId}</span>}
            </>
          ) : null}
        </Seccion>

        {actividad && (
          <>
            <Seccion paso={2} titulo="¿Que paso?">
              <Opciones tarjetas etiquetaAria="Tipo de reporte" opciones={TIPOS} valor={tipo} onCambio={setTipo} />
            </Seccion>

            <Seccion paso={3} titulo="Detalle">
              <div className="hg-grid hg-grid--form">
                {esNC && (
                  <div className="hg-col-span">
                    <Alert
                      tipo="error"
                      critico
                      titulo={`No conformidad: ${tipo === 'Aplazada' ? 'incumplimiento del plazo planificado' : 'cambio del alcance planificado'}`}
                      mensaje={
                        <>
                          <p style={{ margin: '0 0 4px' }}>
                            Al {tipo === 'Aplazada' ? 'aplazar' : 'reformular'} esta actividad se registra una{' '}
                            <strong>no conformidad</strong>, se genera una <strong>alerta</strong> en el proyecto y se
                            descuentan <strong>{PENALIZACION_POR_NC} puntos</strong> del puntaje de desempeno de{' '}
                            {actividad.responsableNombre}. El lider, el gestor o el administrador recibiran la alerta y
                            podran <strong>justificarla</strong> (no descuenta) o convertirla en{' '}
                            <strong>oportunidad de mejora</strong> (descuenta la mitad).
                          </p>
                          <p style={{ margin: '0 0 4px' }}>
                            Referencia: NTC-ISO 9001:2015 —{' '}
                            {CLAUSULAS_ISO[tipo].map((c) => `§${c.numeral} ${c.titulo}`).join('; ')}.
                          </p>
                          <p className="hg-t-xs" style={{ margin: 0, opacity: 0.85 }}>
                            <em>{DISCLAIMER_ISO}</em>
                          </p>
                        </>
                      }
                    />
                  </div>
                )}
                {(
                  <div className="hg-col-span">
                    <EditorTareas
                      tareas={tareas}
                      onCambio={setTareas}
                      completar={tipo === 'Completada'}
                      avanceAnterior={actividad.avance}
                      avanceEsperado={actividad.avanceEsperado}
                      error={errores.tareas ?? errores.avance}
                      equipo={equipo}
                      actividad={actividad}
                      obligatorias={tareasObligatorias}
                      fechaFinMaxima={tipo === 'Aplazada' && fechaFinNueva ? fechaFinNueva : actividad.fechaFin}
                      asignadaPor={registradoPor}
                    />
                  </div>
                )}
                {(tipo === 'Aplazada' || tipo === 'Reformulada') && (
                  <Input
                    label={tipo === 'Aplazada' ? 'Nueva fecha de fin' : 'Nueva fecha de fin (opcional)'}
                    type="date"
                    requerido={tipo === 'Aplazada'}
                    value={fechaFinNueva}
                    min={actividad.fechaFin ?? hoyISO()}
                    error={errores.fechaFinNueva}
                    ayuda={`Hoy termina el ${formatearFecha(actividad.fechaFin)}`}
                    onChange={(e) => setFechaFinNueva(e.target.value)}
                  />
                )}
                {tipo === 'Reformulada' && (
                  <Input
                    label="Nuevo alcance de la actividad"
                    anchoCompleto
                    value={nombreNuevo}
                    error={errores.nombreNuevo}
                    onChange={(e) => setNombreNuevo(e.target.value)}
                  />
                )}
                {esNC && (
                  <Textarea
                    label="Accion correctiva (ISO 9001:2015 §10.2)"
                    anchoCompleto
                    rows={2}
                    requerido
                    value={accionCorrectiva}
                    error={errores.accionCorrectiva}
                    placeholder="¿Que se hara para eliminar la causa y evitar que se repita? Responsable y fecha."
                    onChange={(e) => setAccionCorrectiva(e.target.value)}
                  />
                )}
                <Textarea
                  label={notaObligatoria ? 'Motivo' : 'Comentario (opcional)'}
                  anchoCompleto
                  rows={2}
                  requerido={notaObligatoria}
                  value={nota}
                  error={errores.nota}
                  placeholder={
                    tipo === 'Aplazada'
                      ? '¿Por que se mueve la fecha?'
                      : tipo === 'Bloqueada'
                        ? '¿Que lo frena y quien puede destrabarlo?'
                        : tipo === 'Reformulada'
                          ? '¿Que cambio y quien lo acordo?'
                          : 'Observaciones adicionales sobre la actividad (opcional).'
                  }
                  onChange={(e) => setNota(e.target.value)}
                />
              </div>
            </Seccion>
          </>
        )}
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Editor de tareas de una actividad
// ---------------------------------------------------------------------------

function EditorTareas({
  tareas,
  onCambio,
  completar,
  obligatorias = true,
  fechaFinMaxima,
  avanceAnterior,
  avanceEsperado,
  error,
  equipo,
  actividad,
  asignadaPor,
}: {
  tareas: TareaActividad[]
  onCambio: (t: TareaActividad[]) => void
  /** Al marcar la actividad como terminada, todas las tareas quedan al 100 %. */
  completar?: boolean
  avanceAnterior: number
  avanceEsperado: number
  error?: string
  equipo: MiembroEquipo[]
  actividad: ActividadCalculada
  asignadaPor?: string
  /** En avance/inicio/cierre las tareas son obligatorias; en los demas estados, opcionales. */
  obligatorias?: boolean
  /** Limite de fecha de las tareas (al aplazar, la nueva fecha fin). */
  fechaFinMaxima?: string | null
}) {
  const vistas = completar ? tareas.map((t) => ({ ...t, avance: 100 })) : tareas
  const resultado = completar ? 100 : avanceDesdeTareas(tareas)
  const min = actividad.fechaInicio ?? undefined
  const max = (fechaFinMaxima ?? actividad.fechaFin) || undefined
  const integrantes = equipo.filter((m) => !m.porDesignar && m.nombre)
  const nombreDe = (id?: string | null) => integrantes.find((m) => m.id === id)?.nombre ?? ''

  const cambiar = (id: string, cambio: Partial<TareaActividad>) =>
    onCambio(tareas.map((t) => (t.id === id ? { ...t, ...cambio } : t)))

  const fueraDeRango = (f?: string | null) => Boolean(f && ((min && f < min) || (max && f > max)))

  return (
    <div className="hg-campo">
      <div className="hg-fila" style={{ justifyContent: 'space-between' }}>
        <span className="hg-campo__label" style={{ margin: 0 }}>
          Tareas de la actividad{' '}
          {obligatorias ? (
            <span style={{ color: '#DC2626' }}>*</span>
          ) : (
            <span className="hg-t-xs hg-t-ter">(actualice las que avanzaron)</span>
          )}
        </span>
        <span className="hg-t-sm">
          Avance de la actividad: <strong style={{ color: '#4338CA' }}>{resultado} %</strong>
          <span className="hg-t-xs hg-t-ter">
            {' '}
            (antes {avanceAnterior} %, esperado {avanceEsperado} %)
          </span>
        </span>
      </div>
      <p className="hg-t-xs hg-t-ter" style={{ margin: '2px 0 6px' }}>
        Describa las tareas, a quien se asignan y en que fechas; marque ✔ las que ya estan hechas. Las fechas deben
        estar dentro de la actividad ({formatearFecha(actividad.fechaInicio)} – {formatearFecha(max ?? null)}). El avance de la actividad es
        el promedio de sus tareas{completar ? '; al marcarla como terminada todas quedan al 100 %' : ''}.
      </p>
      <div className="hg-pila" style={{ gap: 8 }}>
        {vistas.map((t, i) => (
          <div
            key={t.id}
            style={{ border: '1px solid var(--hg-borde, #E2E8F0)', borderRadius: 8, padding: '8px 10px' }}
          >
            <div className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <span className="hg-t-xs hg-t-ter" style={{ width: 16, textAlign: 'right' }}>
                {i + 1}
              </span>
              <input
                type="checkbox"
                title="Tarea hecha (100 %)"
                aria-label={`Tarea ${i + 1} hecha`}
                checked={t.avance >= 100}
                disabled={completar}
                onChange={(e) => cambiar(t.id, { avance: e.target.checked ? 100 : 0 })}
                style={{ width: 18, height: 18, accentColor: '#15803D' }}
              />
              <input
                className="hg-input"
                style={{
                  flex: 1,
                  minWidth: 0,
                  textDecoration: t.avance >= 100 ? 'line-through' : undefined,
                  color: t.avance >= 100 ? 'var(--hg-texto-sec, #64748B)' : undefined,
                }}
                placeholder="Ej.: Revisar 120 referencias del tamizaje"
                aria-label={`Descripcion de la tarea ${i + 1}`}
                value={t.descripcion}
                onChange={(e) => cambiar(t.id, { descripcion: e.target.value })}
              />
              <Button
                variante="ghost"
                tamano="sm"
                disabled={tareas.length <= 1}
                onClick={() => onCambio(tareas.filter((x) => x.id !== t.id))}
                aria-label={`Quitar tarea ${i + 1}`}
              >
                ✕
              </Button>
            </div>
            <div className="hg-fila" style={{ gap: 8, marginTop: 6, paddingLeft: 24, flexWrap: 'wrap' }}>
              <label className="hg-t-xs hg-t-sec" style={{ display: 'grid', gap: 2 }}>
                Asignada a
                <select
                  className="hg-input"
                  style={{ minWidth: 170 }}
                  value={t.asignadoAId ?? actividad.responsableId ?? ''}
                  onChange={(e) =>
                    cambiar(t.id, {
                      asignadoAId: e.target.value,
                      asignadoANombre: nombreDe(e.target.value),
                      asignadaPor: asignadaPor ?? t.asignadaPor,
                    })
                  }
                >
                  {integrantes.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                      {m.rolProyecto === 'Lider de proyecto' ? ' (lider)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="hg-t-xs hg-t-sec" style={{ display: 'grid', gap: 2 }}>
                Inicio
                <input
                  type="date"
                  className="hg-input"
                  min={min}
                  max={t.fechaFin || max}
                  value={t.fechaInicio ?? ''}
                  aria-invalid={fueraDeRango(t.fechaInicio)}
                  style={fueraDeRango(t.fechaInicio) ? { borderColor: '#DC2626' } : undefined}
                  onChange={(e) => cambiar(t.id, { fechaInicio: e.target.value || null })}
                />
              </label>
              <label className="hg-t-xs hg-t-sec" style={{ display: 'grid', gap: 2 }}>
                Fin *
                <input
                  type="date"
                  className="hg-input"
                  min={t.fechaInicio || min}
                  max={max}
                  value={t.fechaFin ?? ''}
                  aria-invalid={fueraDeRango(t.fechaFin)}
                  style={fueraDeRango(t.fechaFin) ? { borderColor: '#DC2626' } : undefined}
                  onChange={(e) => cambiar(t.id, { fechaFin: e.target.value || null })}
                />
              </label>
              <label className="hg-t-xs hg-t-sec" style={{ display: 'grid', gap: 2, flex: 1, minWidth: 180 }}>
                Avance
                <span className="hg-fila" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    className="hg-rango"
                    style={{ flex: 1 }}
                    disabled={completar}
                    aria-label={`Avance de la tarea ${i + 1}`}
                    value={t.avance}
                    onChange={(e) => cambiar(t.id, { avance: Number(e.target.value) })}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="hg-input"
                    style={{ width: 66 }}
                    disabled={completar}
                    aria-label={`Porcentaje de la tarea ${i + 1}`}
                    value={t.avance}
                    onChange={(e) =>
                      cambiar(t.id, { avance: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
                    }
                  />
                  %
                </span>
              </label>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 6 }}>
        <Button
          variante="ghost"
          tamano="sm"
          onClick={() =>
            onCambio([...tareas, tareaNueva(actividad, nombreDe(actividad.responsableId), asignadaPor)])
          }
        >
          + Agregar tarea
        </Button>
      </div>
      {error && <span className="hg-campo__error">{error}</span>}
    </div>
  )
}

/** Tarea en blanco: asignada al responsable y con la ventana completa de la actividad. */
function tareaNueva(a: ActividadCalculada, responsable: string, asignadaPor?: string, avance = 0): TareaActividad {
  return {
    id: nuevoId('t'),
    descripcion: '',
    avance,
    fechaInicio: a.fechaInicio,
    fechaFin: a.fechaFin,
    asignadoAId: a.responsableId,
    asignadoANombre: responsable || a.responsableNombre,
    asignadaPor,
  }
}

// ---------------------------------------------------------------------------
// Calificacion del lider
// ---------------------------------------------------------------------------

const NIVELES = [
  { valor: 20, etiqueta: 'Deficiente' },
  { valor: 40, etiqueta: 'Regular' },
  { valor: 60, etiqueta: 'Aceptable' },
  { valor: 80, etiqueta: 'Bueno' },
  { valor: 100, etiqueta: 'Excelente' },
]

const AYUDA_DIMENSION: Record<DimensionCalificacion, string> = {
  cumplimiento: 'Entrega lo comprometido',
  calidad: 'Sin reprocesos',
  puntualidad: 'En la fecha acordada',
  colaboracion: 'Apoya al equipo',
  iniciativa: 'Propone y anticipa',
}

const INICIAL: Record<DimensionCalificacion, number> = {
  cumplimiento: 80,
  calidad: 80,
  puntualidad: 80,
  colaboracion: 80,
  iniciativa: 80,
}

const nivelCercano = (v: number) => NIVELES.reduce((m, n) => (Math.abs(n.valor - v) < Math.abs(m.valor - v) ? n : m)).valor

export function ModalCalificacion({
  abierto,
  onCerrar,
  onGuardado,
  proyectoId,
  corte,
  equipo,
  actividades,
  reportes,
  evaluador,
  miembroInicial,
}: {
  abierto: boolean
  onCerrar: () => void
  onGuardado: () => void
  proyectoId: string
  corte: string
  equipo: MiembroEquipo[]
  actividades: ActividadCalculada[]
  reportes: ReporteSeguimiento[]
  evaluador: { id: string; nombre: string }
  miembroInicial?: string
}) {
  const toast = useToast()
  const [miembroId, setMiembroId] = useState('')
  const [actividadId, setActividadId] = useState('')
  const [puntajes, setPuntajes] = useState(INICIAL)
  const [comentario, setComentario] = useState('')
  const [auto, setAuto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!abierto) return
    setMiembroId(miembroInicial ?? '')
    setActividadId('')
    setPuntajes(INICIAL)
    setComentario('')
    setAuto(false)
    setError('')
  }, [abierto, miembroInicial])

  const candidatos = equipo.filter((m) => !m.porDesignar && m.id !== evaluador.id)
  const propias = actividades.filter((a) => a.responsableId === miembroId && a.avance > 0)
  const total = puntajeCalificacion(puntajes)

  const proponer = () => {
    const acts = actividadId
      ? actividades.filter((a) => a.id === actividadId)
      : actividades.filter((a) => a.responsableId === miembroId)
    const reps = reportes.filter((r) => r.miembroId === miembroId && (!actividadId || r.actividadId === actividadId))
    setPuntajes(autoCalificar(acts, reps, corte))
    setAuto(true)
  }

  const guardar = async () => {
    const m = equipo.find((x) => x.id === miembroId)
    if (!m) {
      setError('Elija a quien califica.')
      return
    }
    setGuardando(true)
    try {
      const act = actividades.find((a) => a.id === actividadId)
      await guardarCalificacion({
        proyectoId,
        miembroId: m.id,
        miembroNombre: m.nombre,
        actividadId: act?.id ?? null,
        actividadNombre: act?.nombre,
        evaluadorId: evaluador.id,
        evaluadorNombre: evaluador.nombre,
        fecha: hoyISO(),
        puntajes,
        comentario,
        autoCalculada: auto,
      })
      toast.exito(`Calificacion de ${m.nombre} guardada: ${total} / 100.`)
      onGuardado()
      onCerrar()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const sem = semaforo(total)

  return (
    <Modal
      abierto={abierto}
      titulo="Calificar desempeno"
      subtitulo={`Califica: ${evaluador.nombre}`}
      onCerrar={onCerrar}
      pie={
        <>
          <Button variante="secondary" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button variante="primary" cargando={guardando} disabled={!miembroId} onClick={() => void guardar()}>
            Guardar calificacion
          </Button>
        </>
      }
    >
      <div className="hg-form">
        <Seccion paso={1} titulo="¿A quien califica?">
          <Opciones
            etiquetaAria="Integrante"
            valor={miembroId}
            onCambio={(v) => {
              setMiembroId(v)
              setActividadId('')
              setError('')
            }}
            opciones={candidatos.map((m) => ({ valor: m.id, etiqueta: m.nombre }))}
          />
          {error && <span className="hg-campo__error">{error}</span>}
        </Seccion>

        {miembroId && (
          <>
            <Seccion paso={2} titulo="¿Sobre que?">
              <Select
                value={actividadId}
                placeholder="Su desempeno general en el periodo"
                opciones={propias.map((a) => ({ valor: a.id, etiqueta: `${a.numero}. ${a.nombre}` }))}
                onChange={(e) => setActividadId(e.target.value)}
              />
            </Seccion>

            <Seccion
              paso={3}
              titulo="Valoracion"
              nota={
                <span className="hg-fila" style={{ justifyContent: 'space-between' }}>
                  <span>{auto ? 'Propuesta calculada con sus datos: ajuste lo que no comparta.' : 'Un clic por fila.'}</span>
                  <Button variante="outline" tamano="sm" onClick={proponer}>
                    Proponer desde sus datos
                  </Button>
                </span>
              }
            >
              <div className="hg-escala">
                <span />
                {NIVELES.map((n) => (
                  <span key={n.valor} className="hg-escala__cabecera">
                    {n.etiqueta}
                  </span>
                ))}
                {DIMENSIONES_CALIFICACION.map((d) => (
                  <Fila
                    key={d.clave}
                    nombre={d.etiqueta}
                    detalle={`${AYUDA_DIMENSION[d.clave]} · peso ${d.peso}`}
                    valor={puntajes[d.clave]}
                    onCambio={(v) => {
                      setPuntajes({ ...puntajes, [d.clave]: v })
                      setAuto(false)
                    }}
                  />
                ))}
              </div>
              <div
                className="hg-fila"
                style={{
                  justifyContent: 'space-between',
                  background: '#F8FAFC',
                  borderRadius: 10,
                  padding: '10px 14px',
                }}
              >
                <span className="hg-t-sm">
                  Puntaje ponderado ·{' '}
                  <strong style={{ color: COLOR_SEMAFORO[sem] }}>
                    {sem === 'alto' ? 'Desempeno alto' : sem === 'medio' ? 'Desempeno medio' : 'Desempeno bajo'}
                  </strong>
                </span>
                <Puntaje valor={total} tamano={26} />
              </div>
            </Seccion>

            <Textarea
              label="Comentario para la persona (opcional)"
              rows={2}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
            />
          </>
        )}
      </div>
    </Modal>
  )
}

function Fila({
  nombre,
  detalle,
  valor,
  onCambio,
}: {
  nombre: string
  detalle: string
  valor: number
  onCambio: (v: number) => void
}) {
  const activo = nivelCercano(valor)
  return (
    <>
      <span className="hg-escala__nombre">
        {nombre}
        <span className="hg-escala__peso">{detalle}</span>
      </span>
      {NIVELES.map((n) => {
        const on = n.valor === activo
        const color = n.valor >= 80 ? '#15803D' : n.valor >= 60 ? '#CA8A04' : '#DC2626'
        return (
          <button
            key={n.valor}
            type="button"
            className="hg-escala__boton"
            aria-pressed={on}
            aria-label={`${nombre}: ${n.etiqueta}`}
            title={on && valor !== n.valor ? `Valor calculado: ${valor}` : n.etiqueta}
            style={on ? { background: color, borderColor: color, color: '#fff', fontWeight: 700 } : undefined}
            onClick={() => onCambio(n.valor)}
          >
            {on ? (valor !== n.valor ? valor : n.valor) : n.valor}
          </button>
        )
      })}
    </>
  )
}
