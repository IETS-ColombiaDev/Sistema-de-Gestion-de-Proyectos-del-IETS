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
  type TipoReporte,
} from '@/domain/types'
import { guardarCalificacion, registrarReporte, validarReporte } from '@/data/seguimiento'
import { Avatar, BadgeTipo, Puntaje } from './comunes'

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
    setNombreNuevo('')
    setFechaFinNueva('')
    setErrores({})
  }, [abierto, miembroInicial, actividadInicial, soloMiembroId])

  useEffect(() => {
    const a = actividadesRef.current.find((x) => x.id === actividadId)
    if (a) {
      setAvance(a.avance)
      setNombreNuevo(a.nombre)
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
    const d = { tipo, avance, fechaFinNueva: fechaFinNueva || null, nombreNuevo, nota }
    const e = validarReporte(actividad, d)
    setErrores(e)
    if (Object.keys(e).length) return
    setGuardando(true)
    try {
      await registrarReporte(actividad, responsable, d, registradoPor)
      toast.exito(`Reporte guardado (${tipo.toLowerCase()}). El cronograma ya lo refleja.`)
      onGuardado()
      onCerrar()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const notaObligatoria = tipo !== 'Avance' && tipo !== 'Iniciada'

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
          ) : (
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
          )}
        </Seccion>

        {actividad && (
          <>
            <Seccion paso={2} titulo="¿Que paso?">
              <Opciones tarjetas etiquetaAria="Tipo de reporte" opciones={TIPOS} valor={tipo} onCambio={setTipo} />
            </Seccion>

            <Seccion paso={3} titulo="Detalle">
              <div className="hg-grid hg-grid--form">
                {(tipo === 'Avance' || tipo === 'Iniciada') && (
                  <div className="hg-col-span hg-campo">
                    <label className="hg-campo__label" htmlFor="rep-avance">
                      Nuevo avance: <span style={{ color: '#4338CA' }}>{avance} %</span>
                      <span className="hg-t-xs hg-t-ter" style={{ fontWeight: 400 }}>
                        (antes {actividad.avance} %, esperado {actividad.avanceEsperado} %)
                      </span>
                    </label>
                    <div className="hg-fila" style={{ gap: 10, flexWrap: 'nowrap' }}>
                      <input
                        id="rep-avance"
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={avance}
                        className="hg-rango"
                        onChange={(e) => setAvance(Number(e.target.value))}
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={avance}
                        className="hg-input"
                        style={{ width: 76 }}
                        aria-label="Avance en porcentaje"
                        onChange={(e) => setAvance(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                      />
                    </div>
                    {errores.avance && <span className="hg-campo__error">{errores.avance}</span>}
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
                          : 'Que se hizo, que falta.'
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
