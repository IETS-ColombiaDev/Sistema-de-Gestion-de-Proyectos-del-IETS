/**
 * Grupo desarrollador — EP-08.
 * La dedicacion se registra en horas/mes: unidad unica decidida en Fase 0
 * para cerrar la ambiguedad D-10 entre el libro (porcentaje) y el instructivo.
 * Los datos personales se limitan al minimo necesario (HG-009).
 */

import { useEffect, useState } from 'react'
import Card from '@/components/Card'
import Button from '@/components/Button'
import Badge from '@/components/Badge'
import KPICard from '@/components/Dashboard/KPICard'
import Table, { type Columna } from '@/components/ui/Table'
import Modal, { ModalConfirmacion } from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { ListaSeleccion, Opciones, Seccion } from '@/components/ui/Guiado'
import { Cargando, Vacio } from '@/components/EstadoVista'
import { useToast } from '@/components/Toast'
import { IconEditar, IconEliminar, IconEquipo, IconMas } from '@/components/icons'
import { estadoColors } from '@/styles/theme'
import { useProyecto } from '@/app/ProyectoContext'
import { useAuth } from '@/auth/AuthContext'
import { puedeEnProyecto } from '@/auth/permisos'
import { eliminarEntidad, guardarEntidad, listarPersonal, listarUsuarios } from '@/data/repo'
import { rutas } from '@/data/adapter'
import { numero } from '@/lib/formato'
import {
  ESTADOS_VINCULACION,
  ROLES_EN_PROYECTO,
  type MiembroEquipo,
  type Persona,
  type Proyecto,
  type RolEnProyecto,
  type Usuario,
} from '@/domain/types'
import { Avatar, BadgeRol, BadgeTipo, Puntaje } from '@/modules/seguimiento/comunes'
import { desempenoPorPersona, type DesempenoPersona } from '@/domain/desempeno'
import Progreso from '@/components/Progreso'
import { BotonDemoEquipoProyecto } from '@/components/BotonDemoEquipos'

const VACIO: Partial<MiembroEquipo> = {
  perfil: '',
  nombre: '',
  porDesignar: false,
  usuarioUid: null,
  dedicacionHorasMes: 0,
  mesesVinculacion: 0,
  estadoVinculacion: 'Por definir',
}

// La paleta de vinculacion vive en el tema, con el resto de las familias de
// estado, para que no haya dos definiciones del mismo color.
const COLOR_VINCULACION = estadoColors.vinculacion as Record<string, { fg: string; bg: string }>

export default function Equipo() {
  const { datos, resumen, cargando, recargar } = useProyecto()
  const { usuario } = useAuth()
  const toast = useToast()

  const proyecto = datos?.proyecto
  const editable = puedeEnProyecto(usuario, proyecto ?? null, 'equipo.editar')

  const [edicion, setEdicion] = useState<Partial<MiembroEquipo> | null>(null)
  const [aEliminar, setAEliminar] = useState<MiembroEquipo | null>(null)
  const [comentario, setComentario] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [personal, setPersonal] = useState<Persona[]>([])
  const [vista, setVista] = useState<'tarjetas' | 'tabla'>('tarjetas')

  useEffect(() => {
    void listarUsuarios().then(setUsuarios)
    void listarPersonal().then(setPersonal)
  }, [])

  if (cargando || !datos || !resumen || !proyecto) return <Cargando />

  const guardar = async () => {
    if (!edicion) return
    const e: Record<string, string> = {}
    if (!edicion.perfil?.trim()) e.perfil = 'El perfil o rol es obligatorio.'
    if (!edicion.porDesignar && !edicion.nombre?.trim()) {
      e.nombre = 'Indique el nombre o marque el perfil como "por designar".'
    }
    if ((edicion.dedicacionHorasMes ?? 0) < 0) e.dedicacionHorasMes = 'No puede ser negativa.'
    setErrores(e)
    if (Object.keys(e).length > 0) return

    setGuardando(true)
    try {
      const u = usuarios.find((x) => x.uid === edicion.usuarioUid)
      const esLider = edicion.rolProyecto === 'Lider de proyecto'
      const eraLider =
        Boolean(edicion.id) &&
        datos.equipo.find((m) => m.id === edicion.id)?.rolProyecto === 'Lider de proyecto'
      if (eraLider && !esLider) {
        // El lider deja el cargo sin reemplazo: la ficha no debe seguir nombrandolo.
        await quitarLiderDeFicha('Deja el cargo de lider sin reemplazo')
      }
      if (esLider) {
        // Un proyecto tiene un solo lider: quien lo era deja el cargo.
        for (const otro of datos.equipo.filter(
          (m) => m.id !== edicion.id && m.rolProyecto === 'Lider de proyecto',
        )) {
          await guardarEntidad<MiembroEquipo>(
            rutas.equipo(proyecto.id),
            { id: otro.id, rolProyecto: 'Coordinador tecnico' },
            {
              proyectoId: proyecto.id,
              entidad: 'miembro',
              etiqueta: `${otro.perfil} · ${otro.nombre}`,
              tipoCambio: 'Otro',
              comentario: `Deja el cargo de lider: lo asume ${edicion.nombre}`,
            },
          )
        }
        await guardarEntidad<Proyecto>(
          rutas.proyectos(),
          {
            id: proyecto.id,
            liderNombre: edicion.nombre ?? '',
            ...(edicion.usuarioUid ? { liderUid: edicion.usuarioUid } : {}),
          },
          {
            proyectoId: proyecto.id,
            entidad: 'proyecto',
            etiqueta: proyecto.nombre,
            tipoCambio: 'Otro',
            comentario: 'Cambio de lider desde el grupo desarrollador',
            invalidaCalculo: false,
          },
        )
      }
      await guardarEntidad<MiembroEquipo>(
        rutas.equipo(proyecto.id),
        {
          ...edicion,
          proyectoId: proyecto.id,
          nombre: edicion.porDesignar ? '' : (edicion.nombre ?? ''),
          correo: u?.correo,
          dedicacionHorasMes: Number(edicion.dedicacionHorasMes) || 0,
          mesesVinculacion: Number(edicion.mesesVinculacion) || 0,
        },
        {
          proyectoId: proyecto.id,
          entidad: 'miembro',
          etiqueta: `${edicion.perfil} · ${edicion.nombre || 'por designar'}`,
          tipoCambio: 'Otro',
          comentario: comentario || undefined,
        },
      )
      toast.exito('Miembro del equipo guardado.')
      setEdicion(null)
      setComentario('')
      await recargar()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  const quitarLiderDeFicha = async (motivo: string) => {
    await guardarEntidad<Proyecto>(
      rutas.proyectos(),
      { id: proyecto.id, liderNombre: '' },
      {
        proyectoId: proyecto.id,
        entidad: 'proyecto',
        etiqueta: proyecto.nombre,
        tipoCambio: 'Otro',
        comentario: motivo,
        invalidaCalculo: false,
      },
    )
  }

  const eliminar = async () => {
    if (!aEliminar) return
    if (aEliminar.rolProyecto === 'Lider de proyecto') {
      await quitarLiderDeFicha(`Baja del lider ${aEliminar.nombre}`)
    }
    await eliminarEntidad<MiembroEquipo>(rutas.equipo(proyecto.id), aEliminar.id, {
      proyectoId: proyecto.id,
      entidad: 'miembro',
      etiqueta: `${aEliminar.perfil} · ${aEliminar.nombre}`,
      tipoCambio: 'Otro',
      comentario,
    })
    toast.exito('Miembro dado de baja del equipo.')
    setAEliminar(null)
    setComentario('')
    await recargar()
  }

  const columnas: Columna<MiembroEquipo>[] = [
    {
      clave: 'perfil',
      titulo: 'Perfil / rol',
      ordenable: true,
      render: (m) => (
        <div>
          <span className="hg-t-bold hg-t-sm">{m.perfil}</span>
          {m.porDesignar && (
            <Badge fg="#92400E" bg="#FEF3C7" titulo="Perfil definido sin persona asignada">
              por designar
            </Badge>
          )}
        </div>
      ),
    },
    {
      clave: 'nombre',
      titulo: 'Persona',
      ordenable: true,
      render: (m) =>
        m.porDesignar ? (
          <span className="hg-t-ter">Sin designar</span>
        ) : (
          <div className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap' }}>
            <Avatar nombre={m.nombre} id={m.id} tamano={30} lider={m.rolProyecto === 'Lider de proyecto'} />
          <div>
            <span className="hg-t-sm">{m.nombre}</span>
            {m.cargoInstitucional && <div className="hg-t-xs hg-t-sec">{m.cargoInstitucional}</div>}
            {m.usuarioUid ? (
              <div className="hg-t-xs hg-t-sec">{m.correo}</div>
            ) : (
              <div className="hg-t-xs hg-t-ter">Sin cuenta institucional vinculada</div>
            )}
          </div>
          </div>
        ),
    },
    {
      clave: 'rolProyecto',
      titulo: 'Cargo en el proyecto',
      ordenable: true,
      valorOrden: (m) =>
        m.rolProyecto ? ROLES_EN_PROYECTO.indexOf(m.rolProyecto) : ROLES_EN_PROYECTO.length,
      render: (m) =>
        m.porDesignar ? null : (
          <BadgeRol rol={m.rolProyecto} lider={m.rolProyecto === 'Lider de proyecto'} />
        ),
    },
    {
      clave: 'dedicacionHorasMes',
      titulo: 'Dedicacion',
      alineacion: 'derecha',
      ordenable: true,
      render: (m) => <span className="hg-t-num">{numero(m.dedicacionHorasMes)} h/mes</span>,
    },
    {
      clave: 'mesesVinculacion',
      titulo: 'Meses',
      alineacion: 'derecha',
      ordenable: true,
      render: (m) => <span className="hg-t-num">{m.mesesVinculacion}</span>,
    },
    {
      clave: 'total',
      titulo: 'Horas totales',
      alineacion: 'derecha',
      ordenable: true,
      valorOrden: (m) => m.dedicacionHorasMes * m.mesesVinculacion,
      render: (m) => (
        <span className="hg-t-num hg-t-sec">{numero(m.dedicacionHorasMes * m.mesesVinculacion)}</span>
      ),
    },
    {
      clave: 'estadoVinculacion',
      titulo: 'Vinculacion',
      ordenable: true,
      render: (m) => {
        const c = COLOR_VINCULACION[m.estadoVinculacion] ?? { fg: '#64748B', bg: '#F1F5F9' }
        return (
          <Badge fg={c.fg} bg={c.bg} punto>
            {m.estadoVinculacion}
          </Badge>
        )
      },
    },
    {
      clave: 'acciones',
      titulo: '',
      alineacion: 'derecha',
      render: (m) =>
        editable && (
          <div className="hg-fila hg-fila--fin no-print" style={{ flexWrap: 'nowrap' }}>
            <Button
              variante="ghost"
              tamano="sm"
              soloIcono
              aria-label={`Editar ${m.perfil}`}
              icono={<IconEditar size={15} />}
              onClick={() => {
                setEdicion(structuredClone(m))
                setErrores({})
              }}
            />
            <Button
              variante="ghost"
              tamano="sm"
              soloIcono
              aria-label={`Dar de baja ${m.perfil}`}
              icono={<IconEliminar size={15} />}
              onClick={() => setAEliminar(m)}
            />
          </div>
        ),
    },
  ]

  const desempeno = desempenoPorPersona(datos, resumen)
  const porMiembro = new Map(desempeno.map((d) => [d.miembro.id, d]))
  const lider = datos.equipo.find((m) => porMiembro.get(m.id)?.esLider)
  const conPersona = datos.equipo.filter((m) => !m.porDesignar)
  const vacantes = datos.equipo.filter((m) => m.porDesignar)
  const rango = (m: MiembroEquipo) =>
    porMiembro.get(m.id)?.esLider ? -1 : m.porDesignar ? 99 : m.rolProyecto ? ROLES_EN_PROYECTO.indexOf(m.rolProyecto) : 50
  const ordenados = [...datos.equipo].sort((a, b) => rango(a) - rango(b) || (a.nombre || a.perfil).localeCompare(b.nombre || b.perfil))

  const horasTotales = datos.equipo.reduce(
    (s, m) => s + m.dedicacionHorasMes * m.mesesVinculacion,
    0,
  )

  return (
    <div className="hg-pila">
      <div className="hg-fila hg-fila--fin">
        <BotonDemoEquipoProyecto proyectoId={proyecto.id} tamano="sm" />
      </div>
      <div className="hg-grid hg-grid--kpi">
        <KPICard etiqueta="Integrantes" valor={resumen.equipo.total} acento="#6366F1" />
        <KPICard
          etiqueta="Perfiles por definir"
          valor={resumen.equipo.porDefinir}
          color={resumen.equipo.porDefinir > 0 ? '#F59E0B' : undefined}
          pie="Registrados sin persona designada"
          acento="#CA8A04"
        />
        <KPICard
          etiqueta="Dedicacion mensual"
          valor={`${numero(resumen.equipo.dedicacionTotalHorasMes)} h`}
          pie="Suma de horas/mes del equipo"
          acento="#0891B2"
        />
        <KPICard
          etiqueta="Horas totales comprometidas"
          valor={numero(horasTotales)}
          pie="Horas/mes x meses de vinculacion"
          acento="#15803D"
        />
      </div>

      <Card
        titulo="Grupo desarrollador"
        subtitulo="Los responsables del cronograma y los actores de la matriz RACI se toman de esta lista."
        acciones={
          editable && (
            <Button
              variante="primary"
              tamano="sm"
              icono={<IconMas size={15} />}
              onClick={() => {
                setEdicion({ ...VACIO })
                setErrores({})
              }}
            >
              Agregar integrante
            </Button>
          )
        }
      >
        {datos.equipo.length === 0 ? (
          <Vacio
            titulo="El equipo aun no tiene integrantes"
            texto="Registre los perfiles necesarios. Puede hacerlo antes de conocer los nombres, marcandolos como 'por designar'."
            icono={<IconEquipo size={24} />}
            accion={
              editable && (
                <Button variante="primary" onClick={() => setEdicion({ ...VACIO })}>
                  Agregar integrante
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="hg-fila no-print" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <span className="hg-t-sm hg-t-sec">
                {lider ? (
                  <>
                    Lider: <strong>{lider.nombre}</strong> ·{' '}
                  </>
                ) : (
                  <span style={{ color: '#B45309' }}>Sin lider asignado · </span>
                )}
                {conPersona.length} persona(s){vacantes.length ? ` · ${vacantes.length} cupo(s) por designar` : ''}
              </span>
              <Opciones<'tarjetas' | 'tabla'>
                etiquetaAria="Forma de ver el equipo"
                valor={vista}
                onCambio={setVista}
                opciones={[
                  { valor: 'tarjetas', etiqueta: 'Tarjetas' },
                  { valor: 'tabla', etiqueta: 'Tabla' },
                ]}
              />
            </div>
            {vista === 'tabla' ? (
              <Table columnas={columnas} filas={datos.equipo} claveDe={(m) => m.id} />
            ) : (
              <div className="hg-miembros">
                {ordenados.map((m) => (
                  <TarjetaMiembro
                    key={m.id}
                    m={m}
                    d={porMiembro.get(m.id)}
                    editable={editable}
                    onEditar={() => {
                      setEdicion(structuredClone(m))
                      setErrores({})
                    }}
                    onBaja={() => setAEliminar(m)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </Card>

      <Modal
        abierto={edicion !== null}
        titulo={edicion?.id ? 'Editar integrante' : 'Agregar integrante'}
        subtitulo="Se registran solo los datos necesarios para la gestion del proyecto."
        onCerrar={() => setEdicion(null)}
        pie={
          <>
            <Button variante="secondary" onClick={() => setEdicion(null)}>
              Cancelar
            </Button>
            <Button variante="primary" onClick={() => void guardar()} cargando={guardando}>
              Guardar
            </Button>
          </>
        }
      >
        {edicion && (
          <FormIntegrante
            edicion={edicion}
            setEdicion={setEdicion}
            errores={errores}
            personal={personal}
            usuarios={usuarios}
            equipo={datos.equipo}
            liderActual={datos.equipo.find((m) => m.rolProyecto === 'Lider de proyecto' && m.id !== edicion.id)}
          />
        )}
      </Modal>

      <ModalConfirmacion
        abierto={Boolean(aEliminar)}
        titulo="Dar de baja al integrante"
        mensaje={
          <>
            <strong>{aEliminar?.perfil}</strong> saldra del equipo activo. Las actividades y asignaciones RACI
            existentes conservan la referencia historica.
          </>
        }
        textoConfirmar="Dar de baja"
        exigeComentario
        comentario={comentario}
        onComentario={setComentario}
        onConfirmar={() => void eliminar()}
        onCerrar={() => {
          setAEliminar(null)
          setComentario('')
        }}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Formulario de integrante, en tres pasos: quien, que cargo, cuanto dedica.
// ---------------------------------------------------------------------------

const DESCRIPCION_CARGO: Record<RolEnProyecto, string> = {
  'Lider de proyecto': 'Responde por el proyecto y califica',
  'Coordinador tecnico': 'Coordina el trabajo tecnico',
  'Gestor de proyecto': 'Cronograma, reportes y seguimiento',
  Metodologo: 'Rigor metodologico',
  Analista: 'Ejecuta el analisis',
  'Apoyo tecnico': 'Tareas tecnicas puntuales',
  'Apoyo administrativo': 'Tramites y logistica',
  'Asesor externo': 'Experto consultado',
}

type Origen = 'directorio' | 'manual' | 'vacante'

function FormIntegrante({
  edicion,
  setEdicion,
  errores,
  personal,
  usuarios,
  equipo,
  liderActual,
}: {
  edicion: Partial<MiembroEquipo>
  setEdicion: (m: Partial<MiembroEquipo>) => void
  errores: Record<string, string>
  personal: Persona[]
  usuarios: Usuario[]
  equipo: MiembroEquipo[]
  liderActual?: MiembroEquipo
}) {
  const [origen, setOrigen] = useState<Origen>(
    edicion.porDesignar ? 'vacante' : edicion.personaId || (!edicion.id && personal.length) ? 'directorio' : 'manual',
  )
  const elegida = personal.find((p) => p.id === edicion.personaId)
  const enEquipo = new Set(equipo.filter((m) => m.id !== edicion.id && m.personaId).map((m) => m.personaId))

  const cambiarOrigen = (o: Origen) => {
    setOrigen(o)
    if (o === 'vacante')
      setEdicion({ ...edicion, porDesignar: true, nombre: '', personaId: null, usuarioUid: null, estadoVinculacion: 'Por definir' })
    else setEdicion({ ...edicion, porDesignar: false, ...(o === 'manual' ? { personaId: null } : {}) })
  }

  const elegir = (id: string) => {
    const p = personal.find((x) => x.id === id)
    if (!p) return
    setEdicion({
      ...edicion,
      porDesignar: false,
      personaId: p.id,
      nombre: p.nombre,
      cargoInstitucional: p.cargo,
      perfil: edicion.perfil || p.cargo,
      estadoVinculacion: p.vinculacion,
    })
  }

  const items = personal
    .filter((p) => p.activo)
    .sort((a, b) => Number(a.vinculacion !== 'Planta') - Number(b.vinculacion !== 'Planta') || a.nombre.localeCompare(b.nombre))
    .map((p) => ({
      id: p.id,
      grupo: p.vinculacion === 'Planta' ? 'Personal de planta' : 'Contratistas',
      texto: `${p.nombre} ${p.cargo}`,
      deshabilitado: enEquipo.has(p.id),
      contenido: (
        <>
          <Avatar nombre={p.nombre} id={p.id} tamano={28} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block' }}>{p.nombre}</span>
            <span className="hg-t-xs hg-t-ter">{p.cargo}</span>
          </span>
          {enEquipo.has(p.id) && <span className="hg-t-xs hg-t-ter">Ya en el equipo</span>}
        </>
      ),
    }))

  return (
    <div className="hg-form">
      <Seccion paso={1} titulo="¿Quien se suma al equipo?">
        <Opciones<Origen>
          etiquetaAria="Origen de la persona"
          valor={origen}
          onCambio={cambiarOrigen}
          opciones={[
            ...(personal.length ? [{ valor: 'directorio' as const, etiqueta: 'Del directorio de personal' }] : []),
            { valor: 'manual', etiqueta: 'Escribir el nombre' },
            { valor: 'vacante', etiqueta: 'Cupo por designar' },
          ]}
        />
        {origen === 'directorio' &&
          (elegida ? (
            <div className="hg-elegido">
              <Avatar nombre={elegida.nombre} id={elegida.id} tamano={32} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="hg-t-sm hg-t-bold">{elegida.nombre}</div>
                <div className="hg-t-xs hg-t-sec">
                  {elegida.cargo} · {elegida.vinculacion}
                </div>
              </div>
              <Button variante="ghost" tamano="sm" onClick={() => setEdicion({ ...edicion, personaId: null, nombre: '' })}>
                Cambiar
              </Button>
            </div>
          ) : (
            <ListaSeleccion
              items={items}
              onElegir={elegir}
              placeholder="Buscar por nombre o cargo…"
              vacio="Nadie coincide con la busqueda."
            />
          ))}
        {origen === 'manual' && (
          <Input
            label="Nombre completo"
            requerido
            value={edicion.nombre ?? ''}
            error={errores.nombre}
            onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })}
          />
        )}
        {origen === 'vacante' && (
          <div className="hg-form__nota" style={{ marginTop: 0 }}>
            Se reserva el perfil en el equipo y se asigna la persona despues.
          </div>
        )}
        {origen === 'directorio' && errores.nombre && <span className="hg-campo__error">Elija una persona de la lista.</span>}
      </Seccion>

      <Seccion
        paso={2}
        titulo="Cargo en el proyecto"
        nota={
          edicion.rolProyecto === 'Lider de proyecto' && liderActual
            ? `Hoy el lider es ${liderActual.nombre}; pasara a coordinador tecnico.`
            : 'Quien es lider responde por el proyecto y califica al equipo. Solo hay uno.'
        }
      >
        <Opciones<RolEnProyecto>
          tarjetas
          etiquetaAria="Cargo en el proyecto"
          valor={edicion.rolProyecto}
          onCambio={(r) => setEdicion({ ...edicion, rolProyecto: r })}
          opciones={ROLES_EN_PROYECTO.map((r) => ({ valor: r, etiqueta: r, descripcion: DESCRIPCION_CARGO[r] }))}
        />
      </Seccion>

      <Seccion paso={3} titulo="Perfil y dedicacion">
        <div className="hg-grid" style={{ gridTemplateColumns: '2fr 1fr 1fr', gap: '14px 12px' }}>
          <Input
            label="Perfil en el proyecto"
            requerido
            value={edicion.perfil ?? ''}
            error={errores.perfil}
            placeholder="Ej.: economista de la salud"
            onChange={(e) => setEdicion({ ...edicion, perfil: e.target.value })}
          />
          <Input
            label="Horas al mes"
            type="number"
            min={0}
            max={240}
            value={edicion.dedicacionHorasMes ?? 0}
            error={errores.dedicacionHorasMes}
            onChange={(e) => setEdicion({ ...edicion, dedicacionHorasMes: Number(e.target.value) })}
          />
          <Input
            label="Meses"
            type="number"
            min={0}
            max={120}
            value={edicion.mesesVinculacion ?? 0}
            onChange={(e) => setEdicion({ ...edicion, mesesVinculacion: Number(e.target.value) })}
          />
        </div>
      </Seccion>

      <details className="hg-form__plegable" open={Boolean(edicion.usuarioUid || edicion.observaciones)}>
        <summary>Mas datos: cuenta en el sistema, vinculacion, observaciones</summary>
        <div className="hg-grid hg-grid--form">
          {!edicion.porDesignar && (
            <Select
              label="Cuenta en el sistema"
              value={edicion.usuarioUid ?? ''}
              placeholder="Sin cuenta"
              ayuda="Con cuenta, la persona puede reportar su propio avance."
              opciones={usuarios.map((u) => ({ valor: u.uid, etiqueta: u.nombre }))}
              onChange={(e) => {
                const u = usuarios.find((x) => x.uid === e.target.value)
                setEdicion({ ...edicion, usuarioUid: e.target.value || null, nombre: edicion.nombre || u?.nombre })
              }}
            />
          )}
          <Select
            label="Tipo de vinculacion"
            value={edicion.estadoVinculacion ?? 'Por definir'}
            opciones={ESTADOS_VINCULACION}
            onChange={(e) =>
              setEdicion({ ...edicion, estadoVinculacion: e.target.value as MiembroEquipo['estadoVinculacion'] })
            }
          />
          <Textarea
            label="Observaciones"
            anchoCompleto
            rows={2}
            value={edicion.observaciones ?? ''}
            onChange={(e) => setEdicion({ ...edicion, observaciones: e.target.value })}
          />
        </div>
      </details>
    </div>
  )
}

function TarjetaMiembro({
  m,
  d,
  editable,
  onEditar,
  onBaja,
}: {
  m: MiembroEquipo
  d?: DesempenoPersona
  editable: boolean
  onEditar: () => void
  onBaja: () => void
}) {
  const act = d?.actividadActual
  const vinc = COLOR_VINCULACION[m.estadoVinculacion] ?? { fg: '#64748B', bg: '#F1F5F9' }
  if (m.porDesignar)
    return (
      <div className="hg-miembro hg-miembro--vacante">
        <div className="hg-miembro__cabeza">
          <div className="hg-miembro__hueco">?</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="hg-miembro__nombre">{m.perfil}</div>
            <div className="hg-t-xs hg-t-ter">Cupo por designar · {numero(m.dedicacionHorasMes)} h/mes</div>
          </div>
        </div>
        {editable && (
          <div className="hg-miembro__acciones no-print">
            <Button variante="outline" tamano="sm" onClick={onEditar}>
              Asignar persona
            </Button>
          </div>
        )}
      </div>
    )
  return (
    <div className={`hg-miembro${d?.esLider ? ' hg-miembro--lider' : ''}`}>
      <div className="hg-miembro__cabeza">
        <Avatar nombre={m.nombre} id={m.id} tamano={40} lider={d?.esLider} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="hg-miembro__nombre">{m.nombre}</div>
          <div className="hg-t-xs hg-t-sec hg-truncar">{m.cargoInstitucional || m.perfil}</div>
        </div>
        {d && d.asignadas > 0 && (
          <div style={{ textAlign: 'right' }} title="Puntaje de desempeno en este proyecto">
            <Puntaje valor={d.compuesto} tamano={20} />
          </div>
        )}
      </div>
      <div className="hg-fila" style={{ gap: 4 }}>
        <BadgeRol rol={m.rolProyecto} lider={d?.esLider} />
        <Badge fg={vinc.fg} bg={vinc.bg}>
          {m.estadoVinculacion}
        </Badge>
        <span className="hg-t-xs hg-t-ter" style={{ marginLeft: 'auto' }}>
          {numero(m.dedicacionHorasMes)} h/mes · {m.mesesVinculacion} meses
        </span>
      </div>
      <div className="hg-miembro__ahora">
        {act ? (
          <>
            <div className="hg-fila" style={{ justifyContent: 'space-between', gap: 6, flexWrap: 'nowrap' }}>
              <span className="hg-truncar" title={act.nombre}>
                <span className="hg-t-ter">Ahora en </span>
                {act.numero}. {act.nombre}
              </span>
              <BadgeTipo tipo={act.avance >= 100 ? 'Completada' : (act.estadoTrabajo ?? (act.avance > 0 ? 'En progreso' : 'Sin iniciar'))} />
            </div>
            <Progreso valor={act.avance} meta={act.avanceEsperado} />
          </>
        ) : (
          <span className="hg-t-ter">
            {d?.asignadas ? 'Termino todas sus actividades.' : 'Sin actividades en el cronograma.'}
          </span>
        )}
      </div>
      <div className="hg-fila hg-t-xs" style={{ justifyContent: 'space-between' }}>
        <span className="hg-t-ter">
          {d?.asignadas ? `${d.completadas}/${d.asignadas} completas` : ''}
          {d?.retrasadas ? <span style={{ color: '#DC2626' }}> · {d.retrasadas} retrasada(s)</span> : null}
          {!m.usuarioUid && <span> · sin cuenta</span>}
        </span>
        {editable && (
          <span className="hg-fila no-print" style={{ gap: 0, flexWrap: 'nowrap' }}>
            <Button variante="ghost" tamano="sm" soloIcono aria-label={`Editar ${m.nombre}`} icono={<IconEditar size={15} />} onClick={onEditar} />
            <Button variante="ghost" tamano="sm" soloIcono aria-label={`Dar de baja ${m.nombre}`} icono={<IconEliminar size={15} />} onClick={onBaja} />
          </span>
        )}
      </div>
    </div>
  )
}
