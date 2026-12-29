/**
 * Personas: talento humano del proyecto y tracker individual.
 *
 * Responde, por cada integrante: quien es (cargo, vinculacion, rol, dedicacion),
 * que tiene a cargo, como va cada actividad y cuanto pesa su trabajo en el
 * avance general. El impacto individual se calcula con la misma regla del
 * avance ponderado del proyecto, asi que la suma de aportes ES el avance
 * general: cuando la persona reporta desde su tracker, se mueve su actividad,
 * su aporte y el avance del proyecto a la vez.
 */

import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Card from '@/components/Card'
import Button from '@/components/Button'
import Badge from '@/components/Badge'
import KPICard from '@/components/Dashboard/KPICard'
import Progreso from '@/components/Progreso'
import { Cargando, Vacio } from '@/components/EstadoVista'
import { IconEquipo, IconMas } from '@/components/icons'
import { useProyecto } from '@/app/ProyectoContext'
import { useAuth } from '@/auth/AuthContext'
import { puedeEnProyecto } from '@/auth/permisos'
import { formatearFecha } from '@/domain/fechas'
import {
  desempenoPorPersona,
  impactoPorPersona,
  type DesempenoPersona,
  type ImpactoPersona,
} from '@/domain/desempeno'
import type { ActividadCalculada, ReporteSeguimiento, TareaActividad } from '@/domain/types'
import { Avatar, BadgeRol, BadgeTipo, colorPersona, haceCuanto, Puntaje } from '../seguimiento/comunes'
import { ModalReporte } from '../seguimiento/formularios'
import NoConformidades from '../seguimiento/NoConformidades'
import { BotonDemoEquipoProyecto } from '@/components/BotonDemoEquipos'

const estadoDe = (a: ActividadCalculada) =>
  a.avance >= 100 ? 'Completada' : (a.estadoTrabajo ?? (a.avance > 0 ? 'En progreso' : 'Sin iniciar'))

const signo = (n: number) => (n > 0 ? `+${n}` : `${n}`)

export default function Personas() {
  const { datos, resumen, cargando, actualizadoEn } = useProyecto()
  const { usuario } = useAuth()
  const [params, setParams] = useSearchParams()
  const [reporte, setReporte] = useState<{ miembro?: string; actividad?: string } | null>(null)

  const personas = useMemo(
    () => (datos && resumen ? desempenoPorPersona(datos, resumen) : []),
    [datos, resumen],
  )
  const impacto = useMemo(
    () => (datos && resumen ? impactoPorPersona(datos, resumen) : []),
    [datos, resumen],
  )

  if (cargando || !datos || !resumen) return <Cargando />

  const proyecto = datos.proyecto
  const miembroPropio = datos.equipo.find((m) => usuario && m.usuarioUid === usuario.uid) ?? null
  const puedeTodos = puedeEnProyecto(usuario, proyecto, 'seguimiento.reportarTodos')
  const puedePropio = puedeEnProyecto(usuario, proyecto, 'seguimiento.reportar') && Boolean(miembroPropio)
  const puedeReportarPor = (id: string) => puedeTodos || (puedePropio && id === miembroPropio?.id)

  if (personas.length === 0) {
    return (
      <Card>
        <Vacio
          titulo="El proyecto aun no tiene talento humano asignado"
          texto="Asigne personas y cargos en el grupo desarrollador para ver su tracker individual."
          icono={<IconEquipo size={24} />}
          accion={
            <div className="hg-fila">
              <BotonDemoEquipoProyecto proyectoId={proyecto.id} variante="primary" />
              <Link to={`/proyectos/${proyecto.id}/equipo`}>
                <Button variante="outline">Ir al grupo desarrollador</Button>
              </Link>
            </div>
          }
        />
      </Card>
    )
  }

  const impactoDe = new Map(impacto.map((i) => [i.miembroId, i]))
  const seleccionId = params.get('persona') ?? personas[0].miembro.id
  const sel = personas.find((p) => p.miembro.id === seleccionId) ?? personas[0]
  const seleccionar = (id: string) => setParams({ persona: id }, { replace: true })

  const planta = personas.filter((p) => p.miembro.estadoVinculacion === 'Planta').length
  const horasMes = personas.reduce((s, p) => s + (Number(p.miembro.dedicacionHorasMes) || 0), 0)
  const frenan = impacto.filter((i) => i.brecha <= -2)

  return (
    <div className="hg-pila">
      <div className="hg-fila" style={{ justifyContent: 'space-between' }}>
        <span className="hg-envivo">
          <span className="hg-envivo__punto" />
          En vivo{actualizadoEn ? ` · actualizado ${actualizadoEn.toLocaleTimeString('es-CO')}` : ''}
        </span>
        <div className="hg-fila">
          <Link to={`/proyectos/${proyecto.id}/seguimiento`} className="hg-t-sm">
            Ver muro de seguimiento →
          </Link>
          <BotonDemoEquipoProyecto proyectoId={proyecto.id} tamano="sm" />
        </div>
      </div>

      <div className="hg-grid hg-grid--kpi">
        <KPICard
          etiqueta="Talento humano"
          valor={personas.length}
          pie={`${planta} de planta · ${personas.length - planta} contratista(s)`}
          acento="#6366F1"
        />
        <KPICard
          etiqueta="Dedicacion del equipo"
          valor={`${horasMes} h/mes`}
          pie="Suma de la dedicacion pactada"
          acento="#0891B2"
        />
        <KPICard
          etiqueta="Avance general"
          valor={`${resumen.avancePonderado} %`}
          pie={`Esperado ${resumen.avanceEsperado} % a la fecha de corte`}
          acento="#15803D"
          pista="Avance ponderado por duracion. Es la suma exacta de los aportes individuales de la tabla de impacto."
        />
        <KPICard
          etiqueta="Personas que frenan el avance"
          valor={frenan.length}
          color={frenan.length ? '#DC2626' : undefined}
          pie="Aportan 2 puntos o mas por debajo de lo esperado"
          acento="#DC2626"
        />
      </div>

      <Card
        titulo="Impacto individual en el avance general"
        subtitulo="Cada franja es lo que una persona ya aporto al avance del proyecto. Lo gris es lo que falta."
      >
        <BarraImpacto impacto={impacto} total={resumen.avancePonderado} onElegir={seleccionar} />
        <div className="hg-tabla-wrap" style={{ marginTop: 'var(--sp-md)' }}>
          <table className="hg-tabla">
            <thead>
              <tr>
                <th>Persona</th>
                <th style={{ textAlign: 'right' }}>Peso en el plan</th>
                <th style={{ textAlign: 'right' }}>Aporte logrado</th>
                <th style={{ textAlign: 'right' }}>Aporte esperado</th>
                <th style={{ textAlign: 'right' }}>Brecha</th>
                <th style={{ textAlign: 'right' }}>Pendiente</th>
                <th style={{ textAlign: 'right' }}>Participacion</th>
              </tr>
            </thead>
            <tbody>
              {impacto.map((i) => (
                <tr
                  key={i.miembroId}
                  onClick={() => seleccionar(i.miembroId)}
                  style={{ cursor: 'pointer', background: i.miembroId === sel.miembro.id ? 'var(--hg-fondo-sutil, #F5F3FF)' : undefined }}
                >
                  <td>
                    <span className="hg-fila" style={{ gap: 6 }}>
                      <Avatar nombre={i.nombre} id={i.miembroId} tamano={22} />
                      {i.nombre}
                    </span>
                  </td>
                  <td className="hg-t-num" style={{ textAlign: 'right' }}>{i.pesoPlan} %</td>
                  <td className="hg-t-num hg-t-bold" style={{ textAlign: 'right' }}>{i.aporte} pts</td>
                  <td className="hg-t-num" style={{ textAlign: 'right' }}>{i.aporteEsperado} pts</td>
                  <td
                    className="hg-t-num"
                    style={{ textAlign: 'right', color: i.brecha < -1 ? '#DC2626' : i.brecha > 1 ? '#15803D' : undefined }}
                  >
                    {signo(i.brecha)}
                  </td>
                  <td className="hg-t-num" style={{ textAlign: 'right' }}>{i.pendiente} pts</td>
                  <td className="hg-t-num" style={{ textAlign: 'right' }}>{i.participacion} %</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="hg-seguimiento" style={{ gridTemplateColumns: 'minmax(260px, 1fr) minmax(0, 2.2fr)' }}>
        <Card titulo="Personas del proyecto" subtitulo="Seleccione una para ver su tracker.">
          <div className="hg-pila" style={{ gap: 6 }}>
            {personas.map((p) => (
              <button
                key={p.miembro.id}
                type="button"
                onClick={() => seleccionar(p.miembro.id)}
                className="hg-persona"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  padding: '8px 10px',
                  borderColor: p.miembro.id === sel.miembro.id ? colorPersona(p.miembro.nombre) : undefined,
                  boxShadow: p.miembro.id === sel.miembro.id ? `0 0 0 2px ${colorPersona(p.miembro.nombre)}33` : undefined,
                }}
              >
                <div className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  <Avatar nombre={p.miembro.nombre} id={p.miembro.id} tamano={32} lider={p.esLider} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="hg-t-sm hg-t-bold" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.miembro.nombre}
                    </div>
                    <div className="hg-t-xs hg-t-sec" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.miembro.cargoInstitucional || p.miembro.perfil}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <Puntaje valor={p.asignadas ? p.compuesto : null} tamano={18} />
                    <div className="hg-t-xs hg-t-ter">{impactoDe.get(p.miembro.id)?.aporte ?? 0} pts</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </Card>

        <TrackerPersona
          p={sel}
          imp={impactoDe.get(sel.miembro.id)}
          actividades={resumen.actividades.filter((a) => a.responsableId === sel.miembro.id && !a.vacia)}
          reportes={(datos.seguimiento ?? []).filter((r) => r.miembroId === sel.miembro.id)}
          puedeReportar={puedeReportarPor(sel.miembro.id)}
          onReportar={(actividad) => setReporte({ miembro: sel.miembro.id, actividad })}
          noConformidades={
            <NoConformidades
              reportes={datos.seguimiento ?? []}
              miembroId={sel.miembro.id}
              puedeTratar={puedeEnProyecto(usuario, proyecto, 'calidad.tratarNC')}
              usuarioNombre={usuario?.nombre ?? 'Sistema'}
              compacto
            />
          }
        />
      </div>

      <ModalReporte
        abierto={reporte !== null}
        onCerrar={() => setReporte(null)}
        onGuardado={() => undefined}
        actividades={resumen.actividades}
        equipo={datos.equipo}
        miembroInicial={reporte?.miembro}
        actividadInicial={reporte?.actividad}
        soloMiembroId={puedeTodos ? null : (miembroPropio?.id ?? null)}
        registradoPor={usuario?.nombre}
      />
    </div>
  )
}

function BarraImpacto({
  impacto,
  total,
  onElegir,
}: {
  impacto: ImpactoPersona[]
  total: number
  onElegir: (id: string) => void
}) {
  const visibles = impacto.filter((i) => i.aporte > 0)
  return (
    <div>
      <div
        style={{ display: 'flex', height: 26, borderRadius: 6, overflow: 'hidden', background: 'var(--hg-borde, #E2E8F0)' }}
        role="img"
        aria-label={`Avance general ${total} %, descompuesto por persona`}
      >
        {visibles.map((i) => (
          <button
            key={i.miembroId}
            type="button"
            onClick={() => onElegir(i.miembroId)}
            title={`${i.nombre}: ${i.aporte} pts (${i.participacion} % de lo logrado)`}
            style={{
              width: `${i.aporte}%`,
              background: colorPersona(i.nombre),
              border: 0,
              borderRight: '1px solid #fff',
              cursor: 'pointer',
              padding: 0,
            }}
          />
        ))}
      </div>
      <div className="hg-fila hg-t-xs hg-t-sec" style={{ gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
        {visibles.map((i) => (
          <span key={i.miembroId} className="hg-fila" style={{ gap: 4 }}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: colorPersona(i.nombre), display: 'inline-block' }} />
            {i.nombre.split(' ')[0]} {i.aporte}
          </span>
        ))}
        <span className="hg-t-bold">= {total} % avance general</span>
      </div>
    </div>
  )
}

function TrackerPersona({
  p,
  imp,
  actividades,
  reportes,
  puedeReportar,
  onReportar,
  noConformidades: panelNC,
}: {
  p: DesempenoPersona
  imp?: ImpactoPersona
  actividades: ActividadCalculada[]
  reportes: ReporteSeguimiento[]
  puedeReportar: boolean
  onReportar: (actividadId?: string) => void
  noConformidades?: React.ReactNode
}) {
  const m = p.miembro
  const ordenadas = [...actividades].sort((a, b) => (a.fechaInicio ?? '').localeCompare(b.fechaInicio ?? ''))
  return (
    <Card
      titulo={
        <span className="hg-fila" style={{ gap: 10 }}>
          <Avatar nombre={m.nombre} id={m.id} tamano={40} lider={p.esLider} />
          <span>
            <span style={{ display: 'block' }}>{m.nombre}</span>
            <span className="hg-t-xs hg-t-sec" style={{ fontWeight: 400 }}>
              {m.cargoInstitucional || m.perfil} · perfil en el proyecto: {m.perfil}
            </span>
          </span>
        </span>
      }
      acciones={
        puedeReportar ? (
          <Button variante="primary" tamano="sm" icono={<IconMas size={15} />} onClick={() => onReportar()} disabled={!p.asignadas}>
            Reportar avance
          </Button>
        ) : undefined
      }
    >
      <div className="hg-fila" style={{ gap: 4, marginBottom: 'var(--sp-sm)' }}>
        <BadgeRol rol={m.rolProyecto} lider={p.esLider} />
        <Badge fg={m.estadoVinculacion === 'Planta' ? '#065F46' : '#9A3412'} bg={m.estadoVinculacion === 'Planta' ? '#D1FAE5' : '#FFEDD5'}>
          {m.estadoVinculacion}
        </Badge>
        {m.dedicacionHorasMes ? <Badge>{m.dedicacionHorasMes} h/mes</Badge> : null}
        {m.mesesVinculacion ? <Badge>{m.mesesVinculacion} meses</Badge> : null}
      </div>

      <div className="hg-grid hg-grid--kpi">
        <KPICard
          etiqueta="Puntaje compuesto"
          valor={<Puntaje valor={p.asignadas ? p.compuesto : null} tamano={26} />}
          pie={`Ejecucion ${p.indiceEjecucion} · lider ${p.calificacionLider ?? '—'}${
            p.penalizacionNC ? ` · −${p.penalizacionNC} por ${p.noConformidades} NC` : ''
          }`}
          pista="60 % ejecucion + 40 % calificacion del lider, menos el descuento por no conformidades (aplazamientos y reformulaciones) segun su tratamiento."

          acento="#6366F1"
        />
        <KPICard
          etiqueta="Aporte al avance general"
          valor={`${imp?.aporte ?? 0} pts`}
          pie={`de ${imp?.pesoPlan ?? 0} % del plan a su cargo`}
          acento="#15803D"
          pista="Puntos porcentuales del avance ponderado del proyecto que provienen de las actividades de esta persona."
        />
        <KPICard
          etiqueta="Brecha vs. esperado"
          valor={signo(imp?.brecha ?? 0)}
          color={(imp?.brecha ?? 0) < -1 ? '#DC2626' : (imp?.brecha ?? 0) > 1 ? '#15803D' : undefined}
          pie={`Esperado ${imp?.aporteEsperado ?? 0} pts a la fecha de corte`}
          acento="#CA8A04"
        />
        <KPICard
          etiqueta="Actividades"
          valor={`${p.completadas} / ${p.asignadas}`}
          pie={`${p.retrasadas} retrasada(s) · ${p.aplazamientos} aplazamiento(s)`}
          acento="#0891B2"
        />
      </div>

      <h4 className="hg-t-sm hg-t-bold" style={{ margin: 'var(--sp-md) 0 var(--sp-xs)' }}>Tracker de actividades</h4>
      {ordenadas.length === 0 ? (
        <p className="hg-t-sm hg-t-sec">Sin actividades asignadas en el cronograma.</p>
      ) : (
        <div className="hg-tabla-wrap">
          <table className="hg-tabla">
            <thead>
              <tr>
                <th>Actividad</th>
                <th>Estado</th>
                <th style={{ minWidth: 150 }}>Avance (vs. esperado)</th>
                <th>Fin</th>
                <th style={{ textAlign: 'right' }}>Peso</th>
                {puedeReportar && <th />}
              </tr>
            </thead>
            <tbody>
              {ordenadas.map((a) => (
                <tr key={a.id}>
                  <td>
                    {a.numero}. {a.nombre}
                    {a.esCritica && <span className="hg-t-xs" style={{ color: '#DC2626' }}> · critica</span>}
                    {a.esEntregable && (
                      <span className="hg-t-xs" style={{ color: '#15803D' }}>
                        {' '}
                        · ✔ entregable ({a.rubrica?.length ?? 0} criterios)
                      </span>
                    )}
                    <ListaTareas tareas={a.tareas} />
                  </td>
                  <td>
                    <BadgeTipo tipo={estadoDe(a)} />
                  </td>
                  <td>
                    <Progreso valor={a.avance} meta={a.avanceEsperado} etiqueta />
                  </td>
                  <td className="hg-t-xs">{formatearFecha(a.fechaFin)}</td>
                  <td className="hg-t-num hg-t-xs" style={{ textAlign: 'right' }}>{a.duracion} d</td>
                  {puedeReportar && (
                    <td>
                      {a.avance < 100 && (
                        <Button tamano="sm" variante="ghost" onClick={() => onReportar(a.id)}>
                          Reportar
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {panelNC && <div style={{ marginTop: 'var(--sp-md)' }}>{panelNC}</div>}

      <h4 className="hg-t-sm hg-t-bold" style={{ margin: 'var(--sp-md) 0 var(--sp-xs)' }}>Historial de reportes</h4>
      {reportes.length === 0 ? (
        <p className="hg-t-sm hg-t-sec">Aun no ha reportado.</p>
      ) : (
        <div className="hg-muro" style={{ maxHeight: 320 }}>
          {reportes.slice(0, 30).map((r) => (
            <div key={r.id} className="hg-muro__item">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="hg-fila" style={{ gap: 6, justifyContent: 'space-between' }}>
                  <span className="hg-fila" style={{ gap: 6 }}>
                    <BadgeTipo tipo={r.tipo} />
                    <span className="hg-t-xs hg-t-sec">{r.actividadNombre}</span>
                  </span>
                  <span className="hg-t-xs hg-t-ter" title={new Date(r.fecha).toLocaleString('es-CO')}>
                    {haceCuanto(r.fecha)}
                  </span>
                </div>
                {r.avanceAnterior !== r.avanceNuevo && (
                  <div className="hg-t-xs hg-t-num">
                    {r.avanceAnterior} % → <strong>{r.avanceNuevo} %</strong>
                  </div>
                )}
                <ListaTareas tareas={r.tareas} />
                {r.nota && <div className="hg-t-xs" style={{ marginTop: 2 }}>{r.nota}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

/** Tareas de una actividad con su avance, en formato compacto. */
export function ListaTareas({ tareas }: { tareas?: TareaActividad[] }) {
  if (!tareas?.length) return null
  return (
    <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>
      {tareas.map((t) => (
        <li key={t.id} className="hg-fila hg-t-xs" style={{ gap: 6, flexWrap: 'nowrap', marginTop: 2 }}>
          <span style={{ color: t.avance >= 100 ? '#15803D' : 'var(--hg-texto-sec, #64748B)' }}>
            {t.avance >= 100 ? '✓' : '•'}
          </span>
          <span style={{ flex: 1, minWidth: 0 }} className="hg-t-sec">
            {t.descripcion}
            <span className="hg-t-ter">
              {t.asignadoANombre ? ` · ${t.asignadoANombre.split(' ').slice(0, 2).join(' ')}` : ''}
              {t.fechaFin ? ` · ${t.fechaInicio ? `${formatearFecha(t.fechaInicio)} – ` : ''}${formatearFecha(t.fechaFin)}` : ''}
            </span>
          </span>
          <span style={{ width: 90 }}>
            <Progreso valor={t.avance} alto={5} />
          </span>
          <span className="hg-t-num" style={{ width: 34, textAlign: 'right' }}>
            {t.avance} %
          </span>
        </li>
      ))}
    </ul>
  )
}
