/**
 * Desempeno y ranking del equipo de un proyecto: por persona, por actividad,
 * Pareto de incidencias y calificaciones del lider.
 */

import { useMemo, useState } from 'react'
import Card from '@/components/Card'
import Button from '@/components/Button'
import KPICard from '@/components/Dashboard/KPICard'
import Tabs from '@/components/Tabs'
import Progreso from '@/components/Progreso'
import Table, { type Columna } from '@/components/ui/Table'
import { Checkbox } from '@/components/ui/Field'
import { Cargando, Vacio } from '@/components/EstadoVista'
import { IconEstrella, IconTrofeo } from '@/components/icons'
import { useProyecto } from '@/app/ProyectoContext'
import { useAuth } from '@/auth/AuthContext'
import { puedeEnProyecto } from '@/auth/permisos'
import { formatearFecha } from '@/domain/fechas'
import {
  COLOR_SEMAFORO,
  desempenoPorActividad,
  desempenoPorPersona,
  desempenoProyecto,
  type DesempenoActividad,
  type DesempenoPersona,
} from '@/domain/desempeno'
import { DIMENSIONES_CALIFICACION, type Calificacion } from '@/domain/types'
import { Avatar, BadgeRol, BadgeTipo, haceCuanto, Puntaje } from '../seguimiento/comunes'
import { ModalCalificacion } from '../seguimiento/formularios'
import {
  DonaEstadoTrabajo,
  GraficoRanking,
  GraficoResultados,
  ParetoAplazamientosPersona,
  ParetoDiasAplazados,
  ParetoIncidenciasFase,
  ParetoRetrasosResponsable,
} from './graficos'

type Vista = 'ranking' | 'actividades' | 'pareto' | 'calificaciones'

export default function Desempeno() {
  const { datos, resumen, cargando } = useProyecto()
  const { usuario } = useAuth()
  const [vista, setVista] = useState<Vista>('ranking')
  const [soloIncidencias, setSoloIncidencias] = useState(false)
  const [calificar, setCalificar] = useState<string | null>(null)

  const personas = useMemo(() => (datos && resumen ? desempenoPorPersona(datos, resumen) : []), [datos, resumen])
  const actividades = useMemo(
    () => (datos && resumen ? desempenoPorActividad(datos, resumen) : []),
    [datos, resumen],
  )
  const global = useMemo(() => (datos ? desempenoProyecto(datos, personas) : null), [datos, personas])

  if (cargando || !datos || !resumen || !global) return <Cargando />

  const proyecto = datos.proyecto
  const puedeCalificar = puedeEnProyecto(usuario, proyecto, 'desempeno.calificar')
  const miembroPropio = datos.equipo.find((m) => usuario && m.usuarioUid === usuario.uid)
  const evaluador = miembroPropio
    ? { id: miembroPropio.id, nombre: miembroPropio.nombre }
    : global.lider
      ? { id: global.lider.miembro.id, nombre: global.lider.miembro.nombre }
      : { id: usuario?.uid ?? 'sistema', nombre: usuario?.nombre ?? 'Sistema' }

  const ranking = personas.filter((p) => p.asignadas > 0)
  const podio = ranking.slice(0, 3)

  const colPersonas: Columna<DesempenoPersona>[] = [
    {
      clave: 'pos',
      titulo: '#',
      render: (_p, i) => <span className="hg-t-bold">{i + 1}</span>,
    },
    {
      clave: 'persona',
      titulo: 'Persona',
      render: (p) => (
        <div className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap' }}>
          <Avatar nombre={p.miembro.nombre} id={p.miembro.id} tamano={30} lider={p.esLider} />
          <div style={{ minWidth: 0 }}>
            <div className="hg-t-sm hg-t-bold">{p.miembro.nombre}</div>
            <BadgeRol rol={p.miembro.rolProyecto} lider={p.esLider} />
          </div>
        </div>
      ),
    },
    { clave: 'asignadas', titulo: 'Asignadas', alineacion: 'derecha', ordenable: true, render: (p) => p.asignadas },
    {
      clave: 'completadas',
      titulo: 'Completas',
      alineacion: 'derecha',
      ordenable: true,
      render: (p) => (
        <span>
          {p.completadas}
          {p.completadas > 0 && (
            <span className="hg-t-xs hg-t-ter"> ({Math.round((p.completadasATiempo / p.completadas) * 100)} % a tiempo)</span>
          )}
        </span>
      ),
    },
    { clave: 'retrasadas', titulo: 'Retrasadas', alineacion: 'derecha', ordenable: true, render: (p) => p.retrasadas },
    { clave: 'aplazamientos', titulo: 'Aplazadas', alineacion: 'derecha', ordenable: true, render: (p) => p.aplazamientos },
    {
      clave: 'reformulaciones',
      titulo: 'Reformuladas',
      alineacion: 'derecha',
      ordenable: true,
      render: (p) => p.reformulaciones,
    },
    {
      clave: 'avancePromedio',
      titulo: 'Avance prom.',
      alineacion: 'derecha',
      ordenable: true,
      render: (p) => `${p.avancePromedio} %`,
    },
    {
      clave: 'indiceEjecucion',
      titulo: 'Ejecucion',
      alineacion: 'derecha',
      ordenable: true,
      pista: 'Avance frente a lo esperado (50 %), puntualidad (30 %) y calidad (20 %), calculados de los datos.',
      render: (p) => p.indiceEjecucion,
    },
    {
      clave: 'calificacionLider',
      titulo: 'Calif. lider',
      alineacion: 'derecha',
      ordenable: true,
      valorOrden: (p) => p.calificacionLider ?? -1,
      render: (p) => (p.calificacionLider == null ? <span className="hg-t-ter">—</span> : p.calificacionLider),
    },
    {
      clave: 'compuesto',
      titulo: 'Puntaje',
      alineacion: 'derecha',
      ordenable: true,
      render: (p) => <Puntaje valor={p.compuesto} />,
    },
  ]

  const colActividades: Columna<DesempenoActividad>[] = [
    {
      clave: 'numero',
      titulo: 'N.°',
      ordenable: true,
      valorOrden: (a) => a.actividad.numero,
      render: (a) => a.actividad.numero,
    },
    {
      clave: 'nombre',
      titulo: 'Actividad',
      render: (a) => (
        <div style={{ minWidth: 200 }}>
          <div className="hg-t-sm">{a.actividad.nombre}</div>
          <div className="hg-t-xs hg-t-sec">{a.responsable}</div>
        </div>
      ),
    },
    { clave: 'estado', titulo: 'Estado declarado', render: (a) => <BadgeTipo tipo={a.estadoTrabajo} /> },
    {
      clave: 'avance',
      titulo: 'Avance',
      ordenable: true,
      valorOrden: (a) => a.actividad.avance,
      render: (a) => (
        <div style={{ minWidth: 110 }}>
          <Progreso valor={a.actividad.avance} meta={a.actividad.avanceEsperado} />
          <span className="hg-t-xs hg-t-ter">
            {a.actividad.avance} % / esp. {a.actividad.avanceEsperado} %
          </span>
        </div>
      ),
    },
    { clave: 'reportes', titulo: 'Reportes', alineacion: 'derecha', ordenable: true, render: (a) => a.reportes },
    {
      clave: 'aplazamientos',
      titulo: 'Aplazada',
      alineacion: 'derecha',
      ordenable: true,
      render: (a) => (a.aplazamientos ? `${a.aplazamientos} (${a.diasAplazados} d)` : '0'),
    },
    {
      clave: 'reformulaciones',
      titulo: 'Reformulada',
      alineacion: 'derecha',
      ordenable: true,
      render: (a) => a.reformulaciones,
    },
    { clave: 'bloqueos', titulo: 'Bloqueos', alineacion: 'derecha', ordenable: true, render: (a) => a.bloqueos },
    {
      clave: 'ultimo',
      titulo: 'Ultimo reporte',
      render: (a) =>
        a.ultimoReporte ? (
          <span className="hg-t-xs">{haceCuanto(a.ultimoReporte.fecha)}</span>
        ) : (
          <span className="hg-t-xs hg-t-ter">—</span>
        ),
    },
    {
      clave: 'calificacion',
      titulo: 'Calif.',
      alineacion: 'derecha',
      ordenable: true,
      valorOrden: (a) => a.calificacion ?? -1,
      render: (a) => <Puntaje valor={a.calificacion} />,
    },
  ]

  const colCalificaciones: Columna<Calificacion>[] = [
    { clave: 'fecha', titulo: 'Fecha', ordenable: true, render: (c) => formatearFecha(c.fecha) },
    { clave: 'miembroNombre', titulo: 'Integrante', ordenable: true, render: (c) => c.miembroNombre },
    {
      clave: 'actividadNombre',
      titulo: 'Sobre',
      render: (c) => <span className="hg-t-xs">{c.actividadNombre ?? 'Valoracion general'}</span>,
    },
    ...DIMENSIONES_CALIFICACION.map((d) => ({
      clave: d.clave,
      titulo: ({ cumplimiento: 'Cumpl.', calidad: 'Calidad', puntualidad: 'Puntual.', colaboracion: 'Colab.', iniciativa: 'Inic.' } as const)[d.clave],
      alineacion: 'derecha' as const,
      pista: `${d.etiqueta} (peso ${d.peso})`,
      render: (c: Calificacion) => c.puntajes[d.clave],
    })),
    { clave: 'puntaje', titulo: 'Puntaje', alineacion: 'derecha', ordenable: true, render: (c) => <Puntaje valor={c.puntaje} /> },
    { clave: 'evaluadorNombre', titulo: 'Evaluo', render: (c) => <span className="hg-t-xs">{c.evaluadorNombre}</span> },
  ]

  const filasActs = soloIncidencias
    ? actividades.filter((a) => a.aplazamientos + a.reformulaciones + a.bloqueos > 0 || a.actividad.estado === 'Retrasada')
    : actividades

  return (
    <div className="hg-pila">
      <div className="hg-grid hg-grid--kpi">
        <KPICard
          etiqueta="Indice del equipo"
          valor={<Puntaje valor={global.indiceEquipo} tamano={28} />}
          pie="Compuesto ponderado por carga"
          acento="#6366F1"
        />
        <KPICard
          etiqueta="Lider"
          valor={<span style={{ fontSize: 'var(--fs-md)' }}>{global.lider?.miembro.nombre ?? 'Sin asignar'}</span>}
          pie={global.lider ? `Puntaje ${global.lider.compuesto} · ${global.calificadas} calificaciones emitidas` : 'Asignelo en el equipo'}
          acento="#CA8A04"
        />
        <KPICard
          etiqueta="Cumplimiento"
          valor={`${global.asignadas ? Math.round((global.completadas / global.asignadas) * 100) : 0} %`}
          pie={`${global.completadas} de ${global.asignadas} completas${global.tasaATiempo != null ? ` · ${global.tasaATiempo} % a tiempo` : ''}`}
          acento="#15803D"
        />
        <KPICard
          etiqueta="Incidencias"
          valor={global.aplazamientos + global.reformulaciones + global.bloqueos}
          pie={`${global.aplazamientos} aplaz. · ${global.reformulaciones} reform. · ${global.bloqueos} bloq.`}
          acento="#B45309"
        />
      </div>

      <Tabs
        opciones={[
          { valor: 'ranking', etiqueta: 'Ranking por persona', conteo: ranking.length },
          { valor: 'actividades', etiqueta: 'Por actividad', conteo: actividades.length },
          { valor: 'pareto', etiqueta: 'Pareto e incidencias' },
          { valor: 'calificaciones', etiqueta: 'Calificaciones', conteo: (datos.calificaciones ?? []).length },
        ]}
        activa={vista}
        onCambiar={(v) => setVista(v as Vista)}
        etiquetaAria="Secciones de desempeno"
      />

      {vista === 'ranking' && (
        <div className="hg-pila">
          {podio.length > 0 && (
            <Card
              titulo={
                <span className="hg-fila" style={{ gap: 6 }}>
                  <IconTrofeo size={18} /> Podio del proyecto
                </span>
              }
            >
              <div className="hg-podio">
                {[podio[1], podio[0], podio[2]].map((p, k) =>
                  p ? (
                    <div className="hg-podio__puesto" key={p.miembro.id}>
                      <Avatar nombre={p.miembro.nombre} id={p.miembro.id} tamano={k === 1 ? 56 : 44} lider={p.esLider} />
                      <div className="hg-t-sm hg-t-bold">{p.miembro.nombre}</div>
                      <div className="hg-t-xs hg-t-sec">{p.miembro.rolProyecto ?? p.miembro.perfil}</div>
                      <Puntaje valor={p.compuesto} tamano={22} />
                      <div
                        className="hg-podio__base"
                        style={{
                          height: [70, 100, 50][k],
                          background: ['#94A3B8', '#CA8A04', '#B45309'][k],
                        }}
                      >
                        {[2, 1, 3][k]}
                      </div>
                    </div>
                  ) : (
                    <div key={k} />
                  ),
                )}
              </div>
            </Card>
          )}
          <Card titulo="Ranking del equipo" subtitulo="Ordenado por puntaje compuesto. Columnas ordenables.">
            {ranking.length === 0 ? (
              <Vacio titulo="Sin personas con actividades" texto="Asigne responsables en el cronograma." />
            ) : (
              <Table columnas={colPersonas} filas={ranking} claveDe={(p) => p.miembro.id} />
            )}
          </Card>
          <div className="hg-grid hg-grid--2">
            <Card>
              <GraficoRanking personas={personas} />
            </Card>
            <Card>
              <GraficoResultados personas={personas} />
            </Card>
          </div>
        </div>
      )}

      {vista === 'actividades' && (
        <Card
          titulo="Desempeno por actividad"
          subtitulo="Cuantas veces se reporto, aplazo o reformulo cada actividad, y como la califico el lider."
          acciones={
            <Checkbox
              label="Solo con incidencias o retraso"
              checked={soloIncidencias}
              onChange={(e) => setSoloIncidencias(e.target.checked)}
            />
          }
        >
          <Table columnas={colActividades} filas={filasActs} claveDe={(a) => a.actividad.id} />
        </Card>
      )}

      {vista === 'pareto' && (
        <div className="hg-pila">
          <div className="hg-grid hg-grid--2">
            <Card>
              <ParetoAplazamientosPersona personas={personas} />
            </Card>
            <Card>
              <ParetoRetrasosResponsable resumen={resumen} />
            </Card>
            <Card>
              <ParetoIncidenciasFase datos={datos} />
            </Card>
            <Card>
              <ParetoDiasAplazados actividades={actividades} />
            </Card>
          </div>
          <div className="hg-grid hg-grid--2">
            <Card>
              <DonaEstadoTrabajo actividades={actividades} />
            </Card>
            <Card titulo="Lectura rapida">
              <ul className="hg-t-sm" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                {personas
                  .filter((p) => p.semaforo === 'bajo' && p.asignadas > 0)
                  .map((p) => (
                    <li key={p.miembro.id}>
                      <strong style={{ color: COLOR_SEMAFORO.bajo }}>{p.miembro.nombre}</strong> esta en zona baja ({p.compuesto}):{' '}
                      {p.retrasadas} retrasada(s), {p.aplazamientos} aplazamiento(s).
                    </li>
                  ))}
                {personas
                  .filter(
                    (p) =>
                      p.diasSinReportar != null &&
                      p.diasSinReportar > 10 &&
                      p.actividadActual &&
                      (p.actividadActual.avanceEsperado > 0 || p.actividadActual.avance > 0),
                  )
                  .map((p) => (
                    <li key={`s-${p.miembro.id}`}>
                      <strong>{p.miembro.nombre}</strong> lleva {p.diasSinReportar} dias sin reportar.
                    </li>
                  ))}
                {personas.filter((p) => p.calificaciones === 0 && !p.esLider && p.asignadas > 0).length > 0 && (
                  <li>
                    Sin calificacion del lider:{' '}
                    {personas
                      .filter((p) => p.calificaciones === 0 && !p.esLider && p.asignadas > 0)
                      .map((p) => p.miembro.nombre)
                      .join(', ')}
                    .
                  </li>
                )}
                {personas.every((p) => p.semaforo !== 'bajo') && <li>Nadie del equipo esta en zona baja.</li>}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {vista === 'calificaciones' && (
        <Card
          titulo="Calificaciones del lider"
          subtitulo="Cada calificacion pondera cumplimiento 25, calidad 25, puntualidad 20, colaboracion 15 e iniciativa 15."
          acciones={
            puedeCalificar && (
              <Button variante="primary" tamano="sm" icono={<IconEstrella size={15} />} onClick={() => setCalificar('')}>
                Calificar
              </Button>
            )
          }
        >
          {(datos.calificaciones ?? []).length === 0 ? (
            <Vacio titulo="Aun no hay calificaciones" texto="El lider califica a cada integrante por actividad o por periodo." />
          ) : (
            <Table columnas={colCalificaciones} filas={datos.calificaciones ?? []} claveDe={(c) => c.id} />
          )}
        </Card>
      )}

      <ModalCalificacion
        abierto={calificar !== null}
        onCerrar={() => setCalificar(null)}
        onGuardado={() => undefined}
        proyectoId={proyecto.id}
        corte={proyecto.fechaCorte}
        equipo={datos.equipo}
        actividades={resumen.actividades}
        reportes={datos.seguimiento ?? []}
        evaluador={evaluador}
        miembroInicial={calificar || undefined}
      />
    </div>
  )
}
