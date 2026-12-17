/**
 * Piezas compartidas por el seguimiento del equipo y el desempeno: avatar,
 * insignias de cargo y estado, y los dos formularios que alimentan los datos
 * (reporte de seguimiento y calificacion del lider).
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import Badge from '@/components/Badge'
import Button from '@/components/Button'
import Modal from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/Toast'
import { IconCorona } from '@/components/icons'
import { iniciales } from '@/lib/formato'
import { hoyISO } from '@/domain/fechas'
import {
  autoCalificar,
  COLOR_REPORTE,
  COLOR_SEMAFORO,
  puntajeCalificacion,
  semaforo,
} from '@/domain/desempeno'
import {
  DIMENSIONES_CALIFICACION,
  TIPOS_REPORTE,
  type ActividadCalculada,
  type DimensionCalificacion,
  type MiembroEquipo,
  type ReporteSeguimiento,
  type TipoReporte,
} from '@/domain/types'
import { guardarCalificacion, registrarReporte, validarReporte } from '@/data/seguimiento'

const PALETA = ['#6366F1', '#0891B2', '#DB2777', '#CA8A04', '#15803D', '#7C3AED', '#EA580C', '#0D9488', '#B91C1C']

export function colorPersona(id: string): string {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETA[h % PALETA.length]
}

export function Avatar({
  nombre,
  id,
  color,
  tamano = 36,
  lider,
}: {
  nombre: string
  id: string
  color?: string
  tamano?: number
  lider?: boolean
}) {
  return (
    <div
      className="hg-avatar-p"
      style={{ width: tamano, height: tamano, fontSize: tamano * 0.38, background: color ?? colorPersona(nombre || id) }}
      title={lider ? `${nombre} · Lider del proyecto` : nombre}
    >
      {iniciales(nombre || '?')}
      {lider && (
        <span className="hg-avatar-p__corona" aria-label="Lider del proyecto">
          <IconCorona size={Math.max(12, tamano * 0.38)} />
        </span>
      )}
    </div>
  )
}

export function BadgeRol({ rol, lider }: { rol?: string; lider?: boolean }) {
  if (lider) {
    return (
      <Badge fg="#854D0E" bg="#FEF9C3" titulo="Lider del proyecto">
        Lider de proyecto
      </Badge>
    )
  }
  if (!rol) return <Badge>Sin cargo</Badge>
  return (
    <Badge fg="#3730A3" bg="#E0E7FF">
      {rol}
    </Badge>
  )
}

export function BadgeTipo({ tipo }: { tipo: string }) {
  const c = COLOR_REPORTE[tipo] ?? { fg: '#475569', bg: '#F1F5F9' }
  return (
    <Badge fg={c.fg} bg={c.bg} punto>
      {tipo}
    </Badge>
  )
}

export function Puntaje({ valor, tamano }: { valor: number | null; tamano?: number }) {
  if (valor == null) return <span className="hg-t-ter hg-t-sm">—</span>
  return (
    <span className="hg-puntaje" style={{ color: COLOR_SEMAFORO[semaforo(valor)], fontSize: tamano }}>
      {valor}
    </span>
  )
}

export function haceCuanto(iso: string): string {
  const ms = Date.now() - Date.parse(iso)
  const min = Math.round(ms / 60000)
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ayer' : `hace ${d} dias`
}

// ---------------------------------------------------------------------------
// Reporte de seguimiento
// ---------------------------------------------------------------------------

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
  const [miembroId, setMiembroId] = useState('')
  const [actividadId, setActividadId] = useState('')
  const [tipo, setTipo] = useState<TipoReporte>('Avance')
  const [avance, setAvance] = useState(0)
  const [fechaFinNueva, setFechaFinNueva] = useState('')
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [nota, setNota] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  // El proyecto se refresca en tiempo real: la lista de actividades cambia de
  // identidad con cada reporte ajeno. El formulario se inicializa SOLO al
  // abrirse o al elegir otra actividad, para no borrar lo que se esta escribiendo.
  const actividadesRef = useRef(actividades)
  actividadesRef.current = actividades

  useEffect(() => {
    if (!abierto) return
    const m = soloMiembroId ?? miembroInicial ?? ''
    setMiembroId(m)
    const act =
      actividadInicial ??
      actividadesRef.current.find((a) => a.responsableId === m && a.avance < 100)?.id ??
      ''
    setActividadId(act)
    setTipo('Avance')
    setNota('')
    setNombreNuevo('')
    setFechaFinNueva('')
    setErrores({})
  }, [abierto, miembroInicial, actividadInicial, soloMiembroId])

  const actividad = actividades.find((a) => a.id === actividadId)
  useEffect(() => {
    const a = actividadesRef.current.find((x) => x.id === actividadId)
    if (a) {
      setAvance(a.avance)
      setNombreNuevo(a.nombre)
    }
  }, [actividadId])

  const disponibles = useMemo(
    () => actividades.filter((a) => !a.vacia && (!miembroId || a.responsableId === miembroId)),
    [actividades, miembroId],
  )
  const miembros = equipo.filter((m) => !m.porDesignar && (!soloMiembroId || m.id === soloMiembroId))

  const guardar = async () => {
    if (!actividad) {
      setErrores({ actividadId: 'Seleccione la actividad.' })
      return
    }
    const responsable = equipo.find((m) => m.id === (miembroId || actividad.responsableId))
    if (!responsable) {
      setErrores({ miembroId: 'La actividad no tiene responsable del equipo.' })
      return
    }
    const d = { tipo, avance, fechaFinNueva: fechaFinNueva || null, nombreNuevo, nota }
    const e = validarReporte(actividad, d)
    setErrores(e)
    if (Object.keys(e).length) return
    setGuardando(true)
    try {
      await registrarReporte(actividad, responsable, d, registradoPor)
      toast.exito(`Reporte "${tipo}" registrado. La actividad ya refleja el cambio.`)
      onGuardado()
      onCerrar()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={abierto}
      titulo="Reportar seguimiento"
      subtitulo="El reporte actualiza la actividad en el cronograma y queda en la historia del desempeno."
      onCerrar={onCerrar}
      pie={
        <>
          <Button variante="secondary" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button variante="primary" cargando={guardando} onClick={() => void guardar()}>
            Registrar reporte
          </Button>
        </>
      }
    >
      <div className="hg-grid hg-grid--form">
        <Select
          label="Persona"
          value={miembroId}
          placeholder={soloMiembroId ? undefined : 'Todas'}
          disabled={Boolean(soloMiembroId)}
          error={errores.miembroId}
          opciones={miembros.map((m) => ({ valor: m.id, etiqueta: `${m.nombre} · ${m.rolProyecto ?? m.perfil}` }))}
          onChange={(e) => {
            setMiembroId(e.target.value)
            setActividadId('')
          }}
        />
        <Select
          label="Actividad"
          requerido
          value={actividadId}
          placeholder="Seleccione"
          error={errores.actividadId}
          opciones={disponibles.map((a) => ({
            valor: a.id,
            etiqueta: `${a.numero}. ${a.nombre} (${a.avance} %)`,
          }))}
          onChange={(e) => setActividadId(e.target.value)}
        />
        <Select
          label="Tipo de reporte"
          value={tipo}
          opciones={TIPOS_REPORTE}
          ayuda={
            tipo === 'Aplazada'
              ? 'Mueve la fecha fin. Cuenta en el desempeno como aplazamiento.'
              : tipo === 'Reformulada'
                ? 'Cambia el alcance o la fecha. Cuenta como reformulacion.'
                : tipo === 'Completada'
                  ? 'Deja la actividad al 100 %.'
                  : undefined
          }
          onChange={(e) => setTipo(e.target.value as TipoReporte)}
        />
        {(tipo === 'Avance' || tipo === 'Iniciada') && (
          <Input
            label={`Avance (${avance} %)`}
            type="range"
            min={0}
            max={100}
            step={5}
            className="hg-rango"
            value={avance}
            error={errores.avance}
            onChange={(e) => setAvance(Number(e.target.value))}
          />
        )}
        {(tipo === 'Aplazada' || tipo === 'Reformulada') && (
          <Input
            label="Nueva fecha de finalizacion"
            type="date"
            requerido={tipo === 'Aplazada'}
            value={fechaFinNueva}
            min={actividad?.fechaFin ?? hoyISO()}
            error={errores.fechaFinNueva}
            ayuda={actividad?.fechaFin ? `Fecha actual: ${actividad.fechaFin}` : undefined}
            onChange={(e) => setFechaFinNueva(e.target.value)}
          />
        )}
        {tipo === 'Reformulada' && (
          <Input
            label="Nuevo alcance / nombre de la actividad"
            anchoCompleto
            value={nombreNuevo}
            error={errores.nombreNuevo}
            onChange={(e) => setNombreNuevo(e.target.value)}
          />
        )}
        <Textarea
          label="Nota"
          anchoCompleto
          rows={3}
          requerido={tipo !== 'Avance' && tipo !== 'Iniciada'}
          value={nota}
          error={errores.nota}
          placeholder="Que se hizo, que falta, que lo frena."
          onChange={(e) => setNota(e.target.value)}
        />
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Calificacion del lider
// ---------------------------------------------------------------------------

const VACIA: Record<DimensionCalificacion, number> = {
  cumplimiento: 80,
  calidad: 80,
  puntualidad: 80,
  colaboracion: 80,
  iniciativa: 80,
}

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
  const [puntajes, setPuntajes] = useState(VACIA)
  const [comentario, setComentario] = useState('')
  const [auto, setAuto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!abierto) return
    setMiembroId(miembroInicial ?? '')
    setActividadId('')
    setPuntajes(VACIA)
    setComentario('')
    setAuto(false)
    setError('')
  }, [abierto, miembroInicial])

  const propias = actividades.filter((a) => a.responsableId === miembroId && a.avance > 0)
  const total = puntajeCalificacion(puntajes)

  const proponer = () => {
    const acts = actividadId
      ? actividades.filter((a) => a.id === actividadId)
      : actividades.filter((a) => a.responsableId === miembroId)
    const reps = reportes.filter(
      (r) => r.miembroId === miembroId && (!actividadId || r.actividadId === actividadId),
    )
    setPuntajes(autoCalificar(acts, reps, corte))
    setAuto(true)
  }

  const guardar = async () => {
    const m = equipo.find((x) => x.id === miembroId)
    if (!m) {
      setError('Seleccione a quien califica.')
      return
    }
    if (m.id === evaluador.id) {
      setError('Nadie se califica a si mismo.')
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
      toast.exito(`Calificacion registrada: ${total} / 100.`)
      onGuardado()
      onCerrar()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal
      abierto={abierto}
      titulo="Calificar desempeno"
      subtitulo={`Evalua: ${evaluador.nombre}. Pesos: cumplimiento 25, calidad 25, puntualidad 20, colaboracion 15, iniciativa 15.`}
      onCerrar={onCerrar}
      pie={
        <>
          <Button variante="secondary" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button variante="primary" cargando={guardando} onClick={() => void guardar()}>
            Guardar calificacion ({total})
          </Button>
        </>
      }
    >
      <div className="hg-grid hg-grid--form">
        <Select
          label="Integrante"
          requerido
          value={miembroId}
          placeholder="Seleccione"
          error={error}
          opciones={equipo
            .filter((m) => !m.porDesignar && m.id !== evaluador.id)
            .map((m) => ({ valor: m.id, etiqueta: `${m.nombre} · ${m.rolProyecto ?? m.perfil}` }))}
          onChange={(e) => {
            setMiembroId(e.target.value)
            setActividadId('')
          }}
        />
        <Select
          label="Actividad (opcional)"
          value={actividadId}
          placeholder="Valoracion general del periodo"
          opciones={propias.map((a) => ({ valor: a.id, etiqueta: `${a.numero}. ${a.nombre}` }))}
          onChange={(e) => setActividadId(e.target.value)}
        />
        <div className="hg-col-span hg-fila" style={{ justifyContent: 'space-between' }}>
          <span className="hg-t-sm hg-t-sec">
            {auto ? 'Propuesta calculada desde los datos; ajustela si hace falta.' : 'Mueva cada dimension de 0 a 100.'}
          </span>
          <Button variante="outline" tamano="sm" disabled={!miembroId} onClick={proponer}>
            Proponer desde los datos
          </Button>
        </div>
        {DIMENSIONES_CALIFICACION.map((d) => (
          <Input
            key={d.clave}
            label={`${d.etiqueta} · ${puntajes[d.clave]} (peso ${d.peso})`}
            type="range"
            min={0}
            max={100}
            step={1}
            className="hg-rango"
            value={puntajes[d.clave]}
            onChange={(e) => setPuntajes({ ...puntajes, [d.clave]: Number(e.target.value) })}
          />
        ))}
        <div className="hg-col-span hg-fila">
          <span className="hg-t-sm hg-t-sec">Puntaje ponderado:</span> <Puntaje valor={total} tamano={26} />
        </div>
        <Textarea
          label="Comentario"
          anchoCompleto
          rows={2}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
        />
      </div>
    </Modal>
  )
}
