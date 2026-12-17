/**
 * Desempeno de toda la cartera: ranking de proyectos, ranking institucional
 * de personas (sumando todos sus proyectos), lideres y Pareto de donde se
 * concentran retrasos, aplazamientos y riesgos.
 */

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Card from '@/components/Card'
import KPICard from '@/components/Dashboard/KPICard'
import Table, { type Columna } from '@/components/ui/Table'
import { BarrasAgrupadas, BarrasHorizontales, Figura } from '@/components/charts'
import type { FilaPortafolio } from '@/app/usePortafolio'
import {
  COLOR_SEMAFORO,
  desempenoPorPersona,
  desempenoProyecto,
  paretoConteos,
  semaforo,
  type DesempenoPersona,
  type DesempenoProyecto,
} from '@/domain/desempeno'
import { Avatar, Puntaje } from '../seguimiento/comunes'
import { ParetoConteo } from './graficos'
import PanelDesempenoProyecto from './PanelDesempenoProyecto'
import { Select } from '@/components/ui/Field'

/** Envoltura: la cartera completa o un proyecto especifico. */
export default function PanelDesempenoGeneral({ filas }: { filas: FilaPortafolio[] }) {
  const [proyectoId, setProyectoId] = useState('')
  const elegido = filas.find((f) => f.proyecto.id === proyectoId)
  return (
    <div className="hg-pila">
      <div className="hg-fila">
        <Select
          label="Ver desempeno de"
          value={proyectoId}
          placeholder="Toda la cartera"
          opciones={filas.map((f) => ({ valor: f.proyecto.id, etiqueta: `${f.proyecto.codigo} · ${f.proyecto.nombre}` }))}
          onChange={(e) => setProyectoId(e.target.value)}
          style={{ minWidth: 320 }}
        />
      </div>
      {elegido ? (
        <PanelDesempenoProyecto datos={elegido.datos} resumen={elegido.resumen} />
      ) : (
        <PanelCartera filas={filas} />
      )}
    </div>
  )
}

interface FilaDesempeno {
  fila: FilaPortafolio
  personas: DesempenoPersona[]
  global: DesempenoProyecto
}

interface PersonaGlobal {
  clave: string
  nombre: string
  cargo: string
  vinculacion: string
  proyectos: string[]
  lideraEn: string[]
  asignadas: number
  completadas: number
  aplazamientos: number
  reformulaciones: number
  retrasadas: number
  compuesto: number
  calificacion: number | null
}

function PanelCartera({ filas }: { filas: FilaPortafolio[] }) {
  const datos = useMemo<FilaDesempeno[]>(
    () =>
      filas.map((f) => {
        const personas = desempenoPorPersona(f.datos, f.resumen)
        return { fila: f, personas, global: desempenoProyecto(f.datos, personas) }
      }),
    [filas],
  )

  const personas = useMemo<PersonaGlobal[]>(() => {
    const m = new Map<string, PersonaGlobal & { _peso: number; _suma: number; _cal: number[] }>()
    for (const d of datos) {
      for (const p of d.personas) {
        if (p.asignadas === 0 && !p.esLider) continue
        const clave = p.miembro.personaId || p.miembro.nombre
        const g =
          m.get(clave) ??
          {
            clave,
            nombre: p.miembro.nombre,
            cargo: p.miembro.cargoInstitucional ?? p.miembro.perfil,
            vinculacion: p.miembro.estadoVinculacion,
            proyectos: [],
            lideraEn: [],
            asignadas: 0,
            completadas: 0,
            aplazamientos: 0,
            reformulaciones: 0,
            retrasadas: 0,
            compuesto: 0,
            calificacion: null,
            _peso: 0,
            _suma: 0,
            _cal: [],
          }
        g.proyectos.push(d.fila.proyecto.codigo)
        if (p.esLider) g.lideraEn.push(d.fila.proyecto.codigo)
        g.asignadas += p.asignadas
        g.completadas += p.completadas
        g.aplazamientos += p.aplazamientos
        g.reformulaciones += p.reformulaciones
        g.retrasadas += p.retrasadas
        const w = Math.max(1, p.asignadas)
        g._peso += w
        g._suma += p.compuesto * w
        if (p.calificacionLider != null) g._cal.push(p.calificacionLider)
        m.set(clave, g)
      }
    }
    return [...m.values()]
      .map(({ _peso, _suma, _cal, ...g }) => ({
        ...g,
        compuesto: _peso ? Math.round(_suma / _peso) : 0,
        calificacion: _cal.length ? Math.round(_cal.reduce((s, x) => s + x, 0) / _cal.length) : null,
      }))
      .filter((g) => g.asignadas > 0)
      .sort((a, b) => b.compuesto - a.compuesto)
  }, [datos])

  if (datos.length === 0) return <p className="hg-t-sm hg-t-sec">Sin proyectos visibles.</p>

  const pesoTotal = datos.reduce((s, d) => s + Math.max(1, d.global.asignadas), 0)
  const indice = Math.round(datos.reduce((s, d) => s + d.global.indiceEquipo * Math.max(1, d.global.asignadas), 0) / pesoTotal)
  const completadas = datos.reduce((s, d) => s + d.global.completadas, 0)
  const asignadas = datos.reduce((s, d) => s + d.global.asignadas, 0)
  const aplaz = datos.reduce((s, d) => s + d.global.aplazamientos, 0)
  const reform = datos.reduce((s, d) => s + d.global.reformulaciones, 0)
  const reportes7 = datos.reduce((s, d) => s + d.global.reportesUltimos7, 0)

  const rankingProyectos = [...datos].sort((a, b) => b.global.indiceEquipo - a.global.indiceEquipo)

  const colPersonas: Columna<PersonaGlobal>[] = [
    { clave: 'pos', titulo: '#', render: (_p, i) => <span className="hg-t-bold">{i + 1}</span> },
    {
      clave: 'nombre',
      titulo: 'Persona',
      ordenable: true,
      render: (p) => (
        <div className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap' }}>
          <Avatar nombre={p.nombre} id={p.clave} tamano={28} lider={p.lideraEn.length > 0} />
          <div>
            <div className="hg-t-sm hg-t-bold">{p.nombre}</div>
            <div className="hg-t-xs hg-t-sec">
              {p.cargo} · {p.vinculacion}
            </div>
          </div>
        </div>
      ),
    },
    {
      clave: 'proyectos',
      titulo: 'Proyectos',
      render: (p) => (
        <span className="hg-t-xs">
          {p.proyectos.join(', ')}
          {p.lideraEn.length > 0 && <span style={{ color: '#CA8A04' }}> · lidera {p.lideraEn.join(', ')}</span>}
        </span>
      ),
    },
    { clave: 'asignadas', titulo: 'Tareas', alineacion: 'derecha', ordenable: true, render: (p) => p.asignadas },
    { clave: 'completadas', titulo: 'Completas', alineacion: 'derecha', ordenable: true, render: (p) => p.completadas },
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
      clave: 'calificacion',
      titulo: 'Calif. lider',
      alineacion: 'derecha',
      ordenable: true,
      valorOrden: (p) => p.calificacion ?? -1,
      render: (p) => p.calificacion ?? <span className="hg-t-ter">—</span>,
    },
    {
      clave: 'compuesto',
      titulo: 'Puntaje',
      alineacion: 'derecha',
      ordenable: true,
      render: (p) => <Puntaje valor={p.compuesto} />,
    },
  ]

  const colLideres: Columna<FilaDesempeno>[] = [
    {
      clave: 'proyecto',
      titulo: 'Proyecto',
      render: (d) => (
        <Link to={`/proyectos/${d.fila.proyecto.id}/desempeno`} className="hg-t-sm">
          <span className="hg-t-mono">{d.fila.proyecto.codigo}</span> · {d.fila.proyecto.nombre}
        </Link>
      ),
    },
    {
      clave: 'lider',
      titulo: 'Lider',
      render: (d) =>
        d.global.lider ? (
          <div className="hg-fila" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <Avatar nombre={d.global.lider.miembro.nombre} id={d.global.lider.miembro.personaId ?? d.global.lider.miembro.id} tamano={26} lider />
            <span className="hg-t-sm">{d.global.lider.miembro.nombre}</span>
          </div>
        ) : (
          <span className="hg-t-sm hg-t-ter">{d.fila.proyecto.liderNombre || 'Sin lider'}</span>
        ),
    },
    { clave: 'personas', titulo: 'Equipo', alineacion: 'derecha', render: (d) => d.global.personas },
    {
      clave: 'cumpl',
      titulo: 'Completas',
      alineacion: 'derecha',
      render: (d) => `${d.global.completadas}/${d.global.asignadas}`,
    },
    {
      clave: 'tiempo',
      titulo: 'A tiempo',
      alineacion: 'derecha',
      render: (d) => (d.global.tasaATiempo == null ? '—' : `${d.global.tasaATiempo} %`),
    },
    {
      clave: 'incid',
      titulo: 'Aplaz./Reform.',
      alineacion: 'derecha',
      render: (d) => `${d.global.aplazamientos}/${d.global.reformulaciones}`,
    },
    { clave: 'cal', titulo: 'Calificaciones', alineacion: 'derecha', render: (d) => d.global.calificadas },
    {
      clave: 'indice',
      titulo: 'Indice equipo',
      alineacion: 'derecha',
      ordenable: true,
      valorOrden: (d) => d.global.indiceEquipo,
      render: (d) => <Puntaje valor={d.global.indiceEquipo} />,
    },
  ]

  return (
    <div className="hg-pila">
      <div className="hg-grid hg-grid--kpi">
        <KPICard
          etiqueta="Indice institucional de equipos"
          valor={<Puntaje valor={indice} tamano={28} />}
          pie="Promedio ponderado por carga de todos los proyectos"
          acento="#6366F1"
        />
        <KPICard
          etiqueta="Tareas completadas"
          valor={`${asignadas ? Math.round((completadas / asignadas) * 100) : 0} %`}
          pie={`${completadas} de ${asignadas}`}
          acento="#15803D"
        />
        <KPICard etiqueta="Aplazamientos" valor={aplaz} pie={`${reform} reformulaciones`} acento="#B45309" />
        <KPICard etiqueta="Reportes 7 dias" valor={reportes7} pie={`${personas.length} personas con tareas`} acento="#0891B2" />
      </div>

      <div className="hg-grid hg-grid--2">
        <Card>
          <Figura titulo="Ranking de proyectos por desempeno del equipo" descripcion="Indice del equipo de cada proyecto (0 a 100).">
            <BarrasHorizontales
              datos={rankingProyectos.map((d, i) => ({
                etiqueta: `${i + 1}. ${d.fila.proyecto.codigo}`,
                valor: d.global.indiceEquipo,
                color: COLOR_SEMAFORO[semaforo(d.global.indiceEquipo)],
                detalle: `${d.fila.proyecto.nombre} · Lider: ${d.global.lider?.miembro.nombre ?? d.fila.proyecto.liderNombre}`,
              }))}
              maximo={100}
              sufijo=""
            />
          </Figura>
        </Card>
        <Card>
          <Figura titulo="Top 10 personas de la institucion" descripcion="Puntaje compuesto sumando todos sus proyectos, ponderado por carga.">
            <BarrasHorizontales
              datos={personas.slice(0, 10).map((p, i) => ({
                etiqueta: `${i + 1}. ${p.nombre.split(' ').slice(0, 2).join(' ')}${p.lideraEn.length ? ' ♛' : ''}`,
                valor: p.compuesto,
                color: COLOR_SEMAFORO[semaforo(p.compuesto)],
                detalle: `${p.cargo} · ${p.proyectos.length} proyecto(s)`,
              }))}
              maximo={100}
              sufijo=""
            />
          </Figura>
        </Card>
      </div>

      <div className="hg-grid hg-grid--2">
        <Card>
          <ParetoConteo
            titulo="Pareto de actividades retrasadas por proyecto"
            descripcion="Que proyectos concentran el atraso de la cartera."
            unidad="actividades"
            vacio="No hay actividades retrasadas en la cartera."
            lineas={paretoConteos(filas.map((f) => ({ clave: f.proyecto.codigo, valor: f.resumen.retrasadas.length })))}
          />
        </Card>
        <Card>
          <ParetoConteo
            titulo="Pareto de actividades retrasadas por lider"
            descripcion="A cargo de quien esta el trabajo atrasado."
            unidad="actividades"
            vacio="No hay actividades retrasadas."
            lineas={paretoConteos(
              [...new Set(filas.map((f) => f.proyecto.liderNombre || 'Sin lider'))].map((l) => ({
                clave: l,
                valor: filas
                  .filter((f) => (f.proyecto.liderNombre || 'Sin lider') === l)
                  .reduce((s, f) => s + f.resumen.retrasadas.length, 0),
              })),
            )}
          />
        </Card>
        <Card>
          <ParetoConteo
            titulo="Pareto de aplazamientos y reformulaciones por persona"
            descripcion="Pocas personas suelen explicar la mayoria de corrimientos."
            unidad="eventos"
            vacio="Sin aplazamientos ni reformulaciones."
            lineas={paretoConteos(
              personas.map((p) => ({ clave: p.nombre.split(' ').slice(0, 2).join(' '), valor: p.aplazamientos + p.reformulaciones })),
            )}
          />
        </Card>
        <Card>
          <ParetoConteo
            titulo="Pareto de riesgos altos y criticos por proyecto"
            descripcion="Riesgos abiertos de nivel alto o critico."
            unidad="riesgos"
            vacio="Sin riesgos altos ni criticos abiertos."
            lineas={paretoConteos(
              filas.map((f) => ({
                clave: f.proyecto.codigo,
                valor: f.resumen.riesgos.filter(
                  (r) => r.estado !== 'Cerrado' && (r.nivel === 'Alto' || r.nivel === 'Critico'),
                ).length,
              })),
            )}
          />
        </Card>
      </div>

      <Card>
        <Figura
          titulo="Resultados de los equipos por proyecto"
          descripcion="Tareas completadas, aplazadas, reformuladas y retrasadas en cada proyecto."
          leyenda={[
            { etiqueta: 'Completadas', color: '#15803D' },
            { etiqueta: 'Aplazadas', color: '#D97706' },
            { etiqueta: 'Reformuladas', color: '#7C3AED' },
            { etiqueta: 'Retrasadas', color: '#DC2626' },
          ]}
        >
          <BarrasAgrupadas
            grupos={datos.map((d) => ({
              etiqueta: d.fila.proyecto.codigo,
              valores: [d.global.completadas, d.global.aplazamientos, d.global.reformulaciones, d.fila.resumen.retrasadas.length],
            }))}
            series={[
              { nombre: 'Completadas', color: '#15803D' },
              { nombre: 'Aplazadas', color: '#D97706' },
              { nombre: 'Reformuladas', color: '#7C3AED' },
              { nombre: 'Retrasadas', color: '#DC2626' },
            ]}
            formato={(n) => n.toLocaleString('es-CO')}
          />
        </Figura>
      </Card>

      <Card titulo="Lideres y equipos" subtitulo="Quien lidera cada proyecto y como rinde su equipo.">
        <Table columnas={colLideres} filas={rankingProyectos} claveDe={(d) => d.fila.proyecto.id} />
      </Card>

      <Card titulo="Ranking institucional de personas" subtitulo="Cada persona una sola vez, con todos sus proyectos.">
        <Table columnas={colPersonas} filas={personas} claveDe={(p) => p.clave} />
      </Card>
    </div>
  )
}
