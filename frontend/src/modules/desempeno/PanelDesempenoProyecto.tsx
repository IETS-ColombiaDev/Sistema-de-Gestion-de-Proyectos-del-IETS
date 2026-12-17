/**
 * Pestana "Equipo y desempeno" del dashboard ejecutivo de un proyecto: el
 * lider, el ranking y los Pareto que dicen donde mirar primero.
 */

import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Card from '@/components/Card'
import KPICard from '@/components/Dashboard/KPICard'
import type { ResumenProyecto } from '@/domain/reglas'
import type { DatosProyecto } from '@/domain/types'
import {
  contarPor,
  desempenoPorActividad,
  desempenoPorPersona,
  desempenoProyecto,
  paretoConteos,
} from '@/domain/desempeno'
import { Avatar, Puntaje, haceCuanto, BadgeTipo } from '../seguimiento/comunes'
import {
  DonaEstadoTrabajo,
  GraficoRanking,
  GraficoResultados,
  ParetoAplazamientosPersona,
  ParetoConteo,
  ParetoIncidenciasFase,
  ParetoRetrasosResponsable,
} from './graficos'

export default function PanelDesempenoProyecto({
  datos,
  resumen,
}: {
  datos: DatosProyecto
  resumen: ResumenProyecto
}) {
  const personas = useMemo(() => desempenoPorPersona(datos, resumen), [datos, resumen])
  const actividades = useMemo(() => desempenoPorActividad(datos, resumen), [datos, resumen])
  const global = useMemo(() => desempenoProyecto(datos, personas), [datos, personas])
  const nombreFase = new Map(datos.proyecto.fases.map((f) => [f.id, f.nombre]))
  const base = `/proyectos/${datos.proyecto.id}`
  const ultimos = (datos.seguimiento ?? []).slice(0, 6)

  const riesgosAbiertos = resumen.riesgos.filter((r) => r.estado !== 'Cerrado' && r.severidad != null)

  return (
    <div className="hg-pila">
      <div className="hg-grid hg-grid--kpi">
        <KPICard
          etiqueta="Lider del proyecto"
          valor={
            global.lider ? (
              <span className="hg-fila" style={{ gap: 8, fontSize: 'var(--fs-md)' }}>
                <Avatar nombre={global.lider.miembro.nombre} id={global.lider.miembro.id} tamano={30} lider />
                {global.lider.miembro.nombre}
              </span>
            ) : (
              'Sin asignar'
            )
          }
          pie={global.lider ? `${global.lider.miembro.cargoInstitucional ?? global.lider.miembro.perfil}` : undefined}
          acento="#CA8A04"
        />
        <KPICard
          etiqueta="Indice del equipo"
          valor={<Puntaje valor={global.indiceEquipo} tamano={28} />}
          pie={`${global.personas} personas · ${global.calificadas} calificaciones`}
          acento="#6366F1"
        />
        <KPICard
          etiqueta="Completadas a tiempo"
          valor={global.tasaATiempo == null ? '—' : `${global.tasaATiempo} %`}
          pie={`${global.completadas} de ${global.asignadas} tareas completas`}
          acento="#15803D"
        />
        <KPICard
          etiqueta="Aplazadas / reformuladas"
          valor={`${global.aplazamientos} / ${global.reformulaciones}`}
          pie={`${global.reportesUltimos7} reportes en los ultimos 7 dias`}
          acento="#B45309"
        />
      </div>

      <div className="hg-grid hg-grid--2">
        <Card
          acciones={<Link to={`${base}/desempeno`} className="hg-t-sm">Ver ranking completo →</Link>}
        >
          <GraficoRanking personas={personas} />
        </Card>
        <Card
          titulo="Ultimos reportes del equipo"
          acciones={<Link to={`${base}/seguimiento`} className="hg-t-sm">Seguimiento en vivo →</Link>}
        >
          {ultimos.length === 0 ? (
            <p className="hg-t-sm hg-t-sec">Aun no hay reportes de seguimiento.</p>
          ) : (
            <div className="hg-muro" style={{ maxHeight: 360 }}>
              {ultimos.map((r) => (
                <div key={r.id} className="hg-muro__item">
                  <Avatar nombre={r.miembroNombre} id={r.miembroId} tamano={28} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="hg-fila" style={{ gap: 6, justifyContent: 'space-between' }}>
                      <span className="hg-t-sm hg-t-bold">{r.miembroNombre}</span>
                      <span className="hg-t-xs hg-t-ter">{haceCuanto(r.fecha)}</span>
                    </div>
                    <div className="hg-fila" style={{ gap: 6 }}>
                      <BadgeTipo tipo={r.tipo} />
                      <span className="hg-t-xs hg-t-sec">{r.actividadNombre}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="hg-grid hg-grid--2">
        <Card>
          <ParetoAplazamientosPersona personas={personas} />
        </Card>
        <Card>
          <ParetoRetrasosResponsable resumen={resumen} />
        </Card>
        <Card>
          <ParetoConteo
            titulo="Pareto de actividades retrasadas por fase"
            descripcion="En que fases se concentra el atraso."
            unidad="actividades"
            vacio="No hay actividades retrasadas."
            lineas={paretoConteos(contarPor(resumen.retrasadas, (a) => nombreFase.get(a.faseId) ?? 'Sin fase'))}
          />
        </Card>
        <Card>
          <ParetoConteo
            titulo="Pareto de riesgos abiertos por categoria"
            descripcion="Severidad acumulada (probabilidad x impacto) por categoria."
            unidad="pts"
            vacio="No hay riesgos abiertos valorados."
            lineas={paretoConteos(
              [...new Set(riesgosAbiertos.map((r) => r.categoria))].map((c) => ({
                clave: c,
                valor: riesgosAbiertos.filter((r) => r.categoria === c).reduce((s, r) => s + (r.severidad ?? 0), 0),
              })),
            )}
          />
        </Card>
        <Card>
          <GraficoResultados personas={personas} />
        </Card>
        <Card>
          <ParetoIncidenciasFase datos={datos} />
        </Card>
      </div>
      <div className="hg-grid hg-grid--2">
        <Card>
          <DonaEstadoTrabajo actividades={actividades} />
        </Card>
      </div>
    </div>
  )
}
