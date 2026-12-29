/**
 * Seguimiento del equipo en tiempo real.
 *
 * Responde de un vistazo: quien es el lider, en que esta cada persona ahora,
 * cuando reporto por ultima vez y como le va. A la derecha, el muro de
 * actividad: cada reporte del equipo aparece en cuanto se registra (en esta
 * pestana, en otra o desde otro equipo) y ya movio la actividad del
 * cronograma.
 */

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Card from '@/components/Card'
import Button from '@/components/Button'
import Badge from '@/components/Badge'
import KPICard from '@/components/Dashboard/KPICard'
import Progreso from '@/components/Progreso'
import { Select } from '@/components/ui/Field'
import { Cargando, Vacio } from '@/components/EstadoVista'
import { IconEquipo, IconEstrella, IconMas, IconPulso } from '@/components/icons'
import { useProyecto } from '@/app/ProyectoContext'
import { useAuth } from '@/auth/AuthContext'
import { puedeEnProyecto } from '@/auth/permisos'
import { formatearFecha } from '@/domain/fechas'
import { desempenoPorPersona, desempenoProyecto, type DesempenoPersona } from '@/domain/desempeno'
import {
  Avatar,
  BadgeRol,
  BadgeTipo,
  haceCuanto,
  Puntaje,
} from './comunes'
import { ModalCalificacion, ModalReporte } from './formularios'
import NoConformidades from './NoConformidades'
import { BotonDemoEquipoProyecto } from '@/components/BotonDemoEquipos'

export default function Seguimiento() {
  const { datos, resumen, cargando, actualizadoEn } = useProyecto()
  const { usuario } = useAuth()
  const [reporte, setReporte] = useState<{ miembro?: string; actividad?: string } | null>(null)
  const [calificar, setCalificar] = useState<{ miembro?: string } | null>(null)
  const [filtroPersona, setFiltroPersona] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')

  const personas = useMemo(
    () => (datos && resumen ? desempenoPorPersona(datos, resumen) : []),
    [datos, resumen],
  )
  const global = useMemo(() => (datos ? desempenoProyecto(datos, personas) : null), [datos, personas])

  if (cargando || !datos || !resumen || !global) return <Cargando />

  const proyecto = datos.proyecto
  const reportes = datos.seguimiento ?? []
  const miembroPropio = datos.equipo.find((m) => usuario && m.usuarioUid === usuario.uid) ?? null
  const puedeTodos = puedeEnProyecto(usuario, proyecto, 'seguimiento.reportarTodos')
  const puedePropio = puedeEnProyecto(usuario, proyecto, 'seguimiento.reportar') && Boolean(miembroPropio)
  const puedeReportar = puedeTodos || puedePropio
  const puedeCalificar = puedeEnProyecto(usuario, proyecto, 'desempeno.calificar')
  const puedeTratarNC = puedeEnProyecto(usuario, proyecto, 'calidad.tratarNC')
  const liderMiembro = global.lider?.miembro ?? null
  const evaluador = miembroPropio
    ? { id: miembroPropio.id, nombre: miembroPropio.nombre }
    : liderMiembro
      ? { id: liderMiembro.id, nombre: liderMiembro.nombre }
      : { id: usuario?.uid ?? 'sistema', nombre: usuario?.nombre ?? 'Sistema' }

  const puedeReportarPor = (p: DesempenoPersona) => puedeTodos || (puedePropio && p.miembro.id === miembroPropio?.id)

  const muro = reportes.filter(
    (r) => (!filtroPersona || r.miembroId === filtroPersona) && (!filtroTipo || r.tipo === filtroTipo),
  )
  const lider = global.lider
  const resto = personas.filter((p) => !p.esLider)
  const porDesignar = datos.equipo.filter((m) => m.porDesignar)

  return (
    <div className="hg-pila">
      <div className="hg-fila" style={{ justifyContent: 'space-between' }}>
        <span className="hg-envivo">
          <span className="hg-envivo__punto" />
          En vivo{actualizadoEn ? ` · actualizado ${actualizadoEn.toLocaleTimeString('es-CO')}` : ''}
        </span>
        <div className="hg-fila">
          <Link to={`/proyectos/${proyecto.id}/desempeno`} className="hg-t-sm">
            Ver desempeno y ranking →
          </Link>
          <BotonDemoEquipoProyecto proyectoId={proyecto.id} tamano="sm" />
          {puedeReportar && (
            <Button
              variante="primary"
              tamano="sm"
              icono={<IconMas size={15} />}
              onClick={() => setReporte({ miembro: puedeTodos ? undefined : miembroPropio?.id })}
            >
              Reportar avance
            </Button>
          )}
        </div>
      </div>

      <div className="hg-grid hg-grid--kpi">
        <KPICard
          etiqueta="Indice del equipo"
          valor={<Puntaje valor={global.indiceEquipo} tamano={28} />}
          pie={`${global.personas} persona(s) · 60 % ejecucion + 40 % calificacion`}
          acento="#6366F1"
          pista="Promedio del puntaje compuesto de cada integrante, ponderado por las actividades que tiene a cargo."
        />
        <KPICard
          etiqueta="Reportes ultimos 7 dias"
          valor={global.reportesUltimos7}
          pie={`${global.reportes} reportes en total`}
          acento="#0891B2"
        />
        <KPICard
          etiqueta="Completadas"
          valor={`${global.completadas} / ${global.asignadas}`}
          pie={global.tasaATiempo == null ? 'Sin cierres aun' : `${global.tasaATiempo} % a tiempo`}
          acento="#15803D"
        />
        <KPICard
          etiqueta="Aplazadas"
          valor={global.aplazamientos}
          color={global.aplazamientos > 0 ? '#B45309' : undefined}
          pie="Reportes que movieron la fecha fin"
          acento="#CA8A04"
        />
        <KPICard
          etiqueta="Reformuladas"
          valor={global.reformulaciones}
          color={global.reformulaciones > 0 ? '#7C3AED' : undefined}
          pie={`${global.bloqueos} bloqueo(s) reportado(s)`}
          acento="#7C3AED"
        />
      </div>

      {(puedeTratarNC || reportes.some((r) => r.tipo === 'Aplazada' || r.tipo === 'Reformulada')) && (
        <NoConformidades
          reportes={reportes}
          puedeTratar={puedeTratarNC}
          usuarioNombre={usuario?.nombre ?? 'Sistema'}
        />
      )}

      {personas.length === 0 ? (
        <Card>
          <Vacio
            titulo="El equipo aun no tiene personas asignadas"
            texto="Asigne personas y cargos en el grupo desarrollador; luego asigneles actividades en el cronograma."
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
      ) : (
        <div className="hg-seguimiento">
          <div className="hg-pila">
            {lider ? (
              <Card
                titulo="Lider del proyecto"
                subtitulo="Responde por el proyecto y califica el desempeno del equipo."
              >
                <TarjetaPersona
                  p={lider}
                  onReportar={puedeReportarPor(lider) ? () => setReporte({ miembro: lider.miembro.id }) : undefined}
                />
              </Card>
            ) : (
              <Card titulo="Lider del proyecto">
                <p className="hg-t-sm hg-t-sec">
                  Ningun integrante tiene el cargo <strong>Lider de proyecto</strong>. Asignelo en el{' '}
                  <Link to={`/proyectos/${proyecto.id}/equipo`}>grupo desarrollador</Link>.
                </p>
              </Card>
            )}

            <Card
              titulo="En que esta cada persona"
              subtitulo="Actividad actual, ultimo reporte y resultados. Ordenados por desempeno."
            >
              <div className="hg-equipo-grid">
                {resto.map((p) => (
                  <TarjetaPersona
                    key={p.miembro.id}
                    p={p}
                      onReportar={puedeReportarPor(p) ? () => setReporte({ miembro: p.miembro.id }) : undefined}
                    onCalificar={puedeCalificar ? () => setCalificar({ miembro: p.miembro.id }) : undefined}
                  />
                ))}
              </div>
              {porDesignar.length > 0 && (
                <p className="hg-t-xs hg-t-ter" style={{ marginTop: 'var(--sp-sm)' }}>
                  {porDesignar.length} perfil(es) sin persona designada: {porDesignar.map((m) => m.perfil).join(', ')}.
                </p>
              )}
            </Card>
          </div>

          <Card
            titulo={
              <span className="hg-fila" style={{ gap: 6 }}>
                <IconPulso size={16} /> Actividad en tiempo real
              </span>
            }
            subtitulo="Cada reporte del equipo, al instante."
          >
            <div className="hg-fila" style={{ marginBottom: 'var(--sp-sm)' }}>
              <Select
                compacto
                value={filtroPersona}
                placeholder="Todas las personas"
                opciones={personas.map((p) => ({ valor: p.miembro.id, etiqueta: p.miembro.nombre }))}
                onChange={(e) => setFiltroPersona(e.target.value)}
              />
              <Select
                compacto
                value={filtroTipo}
                placeholder="Todos los tipos"
                opciones={['Iniciada', 'Avance', 'Completada', 'Aplazada', 'Reformulada', 'Bloqueada']}
                onChange={(e) => setFiltroTipo(e.target.value)}
              />
            </div>
            {muro.length === 0 ? (
              <p className="hg-t-sm hg-t-sec">Aun no hay reportes{filtroPersona || filtroTipo ? ' con ese filtro' : ''}.</p>
            ) : (
              <div className="hg-muro">
                {muro.slice(0, 80).map((r) => {
                  const m = datos.equipo.find((x) => x.id === r.miembroId)
                  return (
                    <div key={r.id} className="hg-muro__item">
                      <Avatar
                        nombre={r.miembroNombre}
                        id={r.miembroId}
                        tamano={30}
                        lider={m?.rolProyecto === 'Lider de proyecto'}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="hg-fila" style={{ gap: 6, justifyContent: 'space-between' }}>
                          <span className="hg-t-sm hg-t-bold">{r.miembroNombre}</span>
                          <span className="hg-t-xs hg-t-ter" title={new Date(r.fecha).toLocaleString('es-CO')}>
                            {haceCuanto(r.fecha)}
                          </span>
                        </div>
                        <div className="hg-fila" style={{ gap: 6, marginTop: 2 }}>
                          <BadgeTipo tipo={r.tipo} />
                          {(r.tipo === 'Aplazada' || r.tipo === 'Reformulada') && (
                            <Badge fg="#B91C1C" bg="#FEE2E2">
                              No conformidad
                            </Badge>
                          )}
                          <span className="hg-t-xs hg-t-sec" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {r.actividadNombre}
                          </span>
                        </div>
                        <div className="hg-t-xs hg-t-sec" style={{ marginTop: 2 }}>
                          {r.avanceAnterior !== r.avanceNuevo && (
                            <span className="hg-t-num">
                              {r.avanceAnterior} % → <strong>{r.avanceNuevo} %</strong>{' '}
                            </span>
                          )}
                          {r.tipo === 'Aplazada' && r.fechaFinAnterior && (
                            <span>
                              Fin {formatearFecha(r.fechaFinAnterior)} → <strong>{formatearFecha(r.fechaFinNueva)}</strong>{' '}
                            </span>
                          )}
                          {r.tipo === 'Reformulada' && r.nombreNuevo !== r.nombreAnterior && (
                            <span>Antes: “{r.nombreAnterior}” </span>
                          )}
                        </div>
                        {r.tareas?.length ? (
                          <div className="hg-t-xs hg-t-sec" style={{ marginTop: 2 }}>
                            {r.tareas.map((t) => `${t.descripcion} (${t.avance} %)`).join(' · ')}
                          </div>
                        ) : null}
                        {r.nota && <div className="hg-t-xs" style={{ marginTop: 2 }}>{r.nota}</div>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {puedeCalificar && personas.length > 0 && (
        <div className="hg-fila hg-fila--fin">
          <Button variante="outline" icono={<IconEstrella size={15} />} onClick={() => setCalificar({})}>
            Calificar a un integrante
          </Button>
        </div>
      )}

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
      <ModalCalificacion
        abierto={calificar !== null}
        onCerrar={() => setCalificar(null)}
        onGuardado={() => undefined}
        proyectoId={proyecto.id}
        corte={proyecto.fechaCorte}
        equipo={datos.equipo}
        actividades={resumen.actividades}
        reportes={reportes}
        evaluador={evaluador}
        miembroInicial={calificar?.miembro}
      />
    </div>
  )
}

function TarjetaPersona({
  p,
  onReportar,
  onCalificar,
}: {
  p: DesempenoPersona
  onReportar?: () => void
  onCalificar?: () => void
}) {
  const m = p.miembro
  const act = p.actividadActual
  const estadoAct = act
    ? act.avance >= 100
      ? 'Completada'
      : (act.estadoTrabajo ?? (act.avance > 0 ? 'En progreso' : 'Sin iniciar'))
    : null
  // Solo es silencio si la actividad actual ya deberia estar en curso.
  const silencio =
    p.diasSinReportar != null && p.diasSinReportar > 10 && act && (act.avanceEsperado > 0 || act.avance > 0)

  return (
    <div className={`hg-persona${p.esLider ? ' hg-persona--lider' : ''}`}>
      <div className="hg-persona__cabeza">
        <Avatar nombre={m.nombre} id={m.id} tamano={42} lider={p.esLider} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="hg-persona__nombre">{m.nombre}</div>
          <div className="hg-t-xs hg-t-sec">{m.cargoInstitucional || m.perfil}</div>
          <div className="hg-fila" style={{ gap: 4, marginTop: 3 }}>
            <BadgeRol rol={m.rolProyecto} lider={p.esLider} />
            <Badge fg={m.estadoVinculacion === 'Planta' ? '#065F46' : '#9A3412'} bg={m.estadoVinculacion === 'Planta' ? '#D1FAE5' : '#FFEDD5'}>
              {m.estadoVinculacion}
            </Badge>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Puntaje valor={p.asignadas ? p.compuesto : null} tamano={24} />
          <div className="hg-t-xs hg-t-ter">puntaje</div>
        </div>
      </div>

      <div className="hg-persona__ahora">
        {act ? (
          <>
            <div className="hg-fila" style={{ justifyContent: 'space-between', gap: 6 }}>
              <span className="hg-t-ter">Ahora en</span>
              {estadoAct && <BadgeTipo tipo={estadoAct} />}
            </div>
            <div className="hg-t-bold" style={{ margin: '2px 0 4px' }}>
              {act.numero}. {act.nombre}
            </div>
            <Progreso valor={act.avance} meta={act.avanceEsperado} />
            <div className="hg-fila hg-t-ter" style={{ justifyContent: 'space-between', marginTop: 3 }}>
              <span>
                {act.avance} % · esperado {act.avanceEsperado} %
              </span>
              <span>fin {formatearFecha(act.fechaFin)}</span>
            </div>
          </>
        ) : (
          <span className="hg-t-ter">{p.asignadas ? 'Todas sus actividades estan completas.' : 'Sin actividades asignadas.'}</span>
        )}
      </div>

      <div className="hg-persona__cifras">
        <div className="hg-persona__cifra">
          <b style={{ color: '#15803D' }}>{p.completadas}</b>
          <span>completas</span>
        </div>
        <div className="hg-persona__cifra">
          <b style={{ color: p.retrasadas ? '#DC2626' : undefined }}>{p.retrasadas}</b>
          <span>retrasadas</span>
        </div>
        <div className="hg-persona__cifra">
          <b style={{ color: p.aplazamientos ? '#B45309' : undefined }}>{p.aplazamientos}</b>
          <span>aplazadas</span>
        </div>
        <div className="hg-persona__cifra">
          <b style={{ color: p.reformulaciones ? '#7C3AED' : undefined }}>{p.reformulaciones}</b>
          <span>reformul.</span>
        </div>
      </div>

      <div className="hg-fila hg-t-xs" style={{ justifyContent: 'space-between' }}>
        <span className={silencio ? '' : 'hg-t-ter'} style={silencio ? { color: '#B45309' } : undefined}>
          {p.ultimoReporte
            ? `Ultimo reporte ${haceCuanto(p.ultimoReporte.fecha)}`
            : p.asignadas
              ? 'Sin reportes'
              : ''}
          {silencio ? ' · sin reportar' : ''}
        </span>
        <span className="hg-t-ter">
          Calif. lider: {p.calificacionLider ?? '—'}
          {p.calificaciones ? ` (${p.calificaciones})` : ''}
        </span>
      </div>

      {(onReportar || onCalificar) && (
        <div className="hg-fila no-print" style={{ gap: 6 }}>
          {onReportar && (
            <Button tamano="sm" variante="secondary" onClick={onReportar} disabled={!p.asignadas}>
              Reportar
            </Button>
          )}
          {onCalificar && (
            <Button tamano="sm" variante="ghost" icono={<IconEstrella size={14} />} onClick={onCalificar}>
              Calificar
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
