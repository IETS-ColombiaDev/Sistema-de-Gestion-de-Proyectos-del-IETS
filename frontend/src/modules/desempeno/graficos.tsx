/**
 * Graficos de desempeno reutilizables: la pagina de desempeno del proyecto, el
 * dashboard ejecutivo y el tablero general consumen los mismos, para que la
 * misma pregunta no se responda con dos dibujos distintos.
 */

import { BarrasAgrupadas, BarrasHorizontales, Dona, Figura, Pareto } from '@/components/charts'
import {
  COLOR_REPORTE,
  COLOR_SEMAFORO,
  contarPor,
  paretoConteos,
  type DesempenoActividad,
  type DesempenoPersona,
  type LineaParetoConteo,
} from '@/domain/desempeno'
import type { ResumenProyecto } from '@/domain/reglas'
import type { DatosProyecto } from '@/domain/types'

const fmtN = (n: number) => n.toLocaleString('es-CO')

function TablaPareto({ lineas, unidad }: { lineas: LineaParetoConteo[]; unidad: string }) {
  return (
    <table className="hg-tabla">
      <thead>
        <tr>
          <th>Categoria</th>
          <th style={{ textAlign: 'right' }}>{unidad}</th>
          <th style={{ textAlign: 'right' }}>%</th>
          <th style={{ textAlign: 'right' }}>Acumulado</th>
        </tr>
      </thead>
      <tbody>
        {lineas.map((l) => (
          <tr key={l.clave}>
            <td>
              {l.clave}
              {l.enElNucleo ? ' ★' : ''}
            </td>
            <td style={{ textAlign: 'right' }}>{fmtN(l.importe)}</td>
            <td style={{ textAlign: 'right' }}>{l.participacion} %</td>
            <td style={{ textAlign: 'right' }}>{l.acumulada} %</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ParetoConteo({
  titulo,
  descripcion,
  lineas,
  unidad,
  vacio,
  alto,
}: {
  titulo: string
  descripcion: string
  lineas: LineaParetoConteo[]
  unidad: string
  vacio: string
  alto?: number
}) {
  if (lineas.length === 0) {
    return (
      <Figura titulo={titulo} descripcion={descripcion}>
        <p className="hg-t-sm hg-t-sec">{vacio}</p>
      </Figura>
    )
  }
  const nucleo = lineas.filter((l) => l.enElNucleo)
  return (
    <Figura
      titulo={titulo}
      descripcion={`${descripcion} ${nucleo.length} de ${lineas.length} explican el ${nucleo[nucleo.length - 1]?.acumulada ?? 0} %.`}
      tabla={<TablaPareto lineas={lineas} unidad={unidad} />}
    >
      <Pareto lineas={lineas} formato={(n) => `${fmtN(n)} ${unidad}`} alto={alto} concepto="total" />
    </Figura>
  )
}

const corto = (n: string) => {
  const partes = n.split(' ')
  return partes.length > 2 ? `${partes[0]} ${partes[partes.length - 2]}` : n
}

export function GraficoRanking({ personas }: { personas: DesempenoPersona[] }) {
  const conTrabajo = personas.filter((p) => p.asignadas > 0)
  return (
    <Figura
      titulo="Ranking de desempeno"
      descripcion="Puntaje compuesto: 60 % ejecucion (avance frente a lo esperado, puntualidad, calidad) + 40 % calificacion del lider."
      leyenda={[
        { etiqueta: 'Alto (80+)', color: COLOR_SEMAFORO.alto },
        { etiqueta: 'Medio (60-79)', color: COLOR_SEMAFORO.medio },
        { etiqueta: 'Bajo (<60)', color: COLOR_SEMAFORO.bajo },
      ]}
    >
      <BarrasHorizontales
        datos={conTrabajo.map((p, i) => ({
          etiqueta: `${i + 1}. ${corto(p.miembro.nombre)}${p.esLider ? ' ♛' : ''}`,
          valor: p.compuesto,
          color: COLOR_SEMAFORO[p.semaforo],
          detalle: `Ejecucion ${p.indiceEjecucion} · Calif. lider ${p.calificacionLider ?? 'sin calificar'} · ${p.completadas}/${p.asignadas} completas`,
        }))}
        maximo={100}
        sufijo=""
      />
    </Figura>
  )
}

export function GraficoResultados({ personas }: { personas: DesempenoPersona[] }) {
  const conTrabajo = personas.filter((p) => p.asignadas > 0)
  return (
    <Figura
      titulo="Resultados por persona"
      descripcion="Tareas completadas frente a tareas aplazadas, reformuladas y retrasadas."
      leyenda={[
        { etiqueta: 'Completadas', color: COLOR_REPORTE.Completada.fg },
        { etiqueta: 'Aplazadas', color: '#D97706' },
        { etiqueta: 'Reformuladas', color: COLOR_REPORTE.Reformulada.fg },
        { etiqueta: 'Retrasadas', color: '#DC2626' },
      ]}
    >
      <BarrasAgrupadas
        grupos={conTrabajo.map((p) => ({
          etiqueta: corto(p.miembro.nombre),
          valores: [p.completadas, p.aplazamientos, p.reformulaciones, p.retrasadas],
        }))}
        series={[
          { nombre: 'Completadas', color: COLOR_REPORTE.Completada.fg },
          { nombre: 'Aplazadas', color: '#D97706' },
          { nombre: 'Reformuladas', color: COLOR_REPORTE.Reformulada.fg },
          { nombre: 'Retrasadas', color: '#DC2626' },
        ]}
        formato={fmtN}
      />
    </Figura>
  )
}

export function ParetoAplazamientosPersona({ personas, alto }: { personas: DesempenoPersona[]; alto?: number }) {
  return (
    <ParetoConteo
      titulo="Pareto de aplazamientos por persona"
      descripcion="Quien concentra los aplazamientos y reformulaciones."
      unidad="eventos"
      vacio="Nadie ha aplazado ni reformulado tareas."
      alto={alto}
      lineas={paretoConteos(
        personas.map((p) => ({ clave: corto(p.miembro.nombre), valor: p.aplazamientos + p.reformulaciones })),
      )}
    />
  )
}

export function ParetoRetrasosResponsable({ resumen, alto }: { resumen: ResumenProyecto; alto?: number }) {
  return (
    <ParetoConteo
      titulo="Pareto de actividades retrasadas por responsable"
      descripcion="Donde se acumula el trabajo atrasado."
      unidad="actividades"
      vacio="No hay actividades retrasadas."
      alto={alto}
      lineas={paretoConteos(contarPor(resumen.retrasadas, (a) => corto(a.responsableNombre || 'Sin responsable')))}
    />
  )
}

export function ParetoIncidenciasFase({
  datos,
  alto,
}: {
  datos: DatosProyecto
  alto?: number
}) {
  const faseDe = new Map(datos.actividades.map((a) => [a.id, a.faseId]))
  const nombreFase = new Map(datos.proyecto.fases.map((f) => [f.id, f.nombre]))
  const incidencias = (datos.seguimiento ?? []).filter((r) =>
    ['Aplazada', 'Reformulada', 'Bloqueada'].includes(r.tipo),
  )
  return (
    <ParetoConteo
      titulo="Pareto de incidencias por fase"
      descripcion="Aplazamientos, reformulaciones y bloqueos agrupados por fase del proyecto."
      unidad="incidencias"
      vacio="Sin incidencias reportadas."
      alto={alto}
      lineas={paretoConteos(
        contarPor(incidencias, (r) => nombreFase.get(faseDe.get(r.actividadId) ?? '') ?? 'Sin fase'),
      )}
    />
  )
}

export function ParetoDiasAplazados({ actividades, alto }: { actividades: DesempenoActividad[]; alto?: number }) {
  return (
    <ParetoConteo
      titulo="Pareto de dias aplazados por actividad"
      descripcion="Que actividades acumulan mas dias de corrimiento de su fecha fin."
      unidad="dias"
      vacio="Ninguna actividad ha sido aplazada."
      alto={alto}
      lineas={paretoConteos(
        actividades.map((a) => ({
          clave: `${a.actividad.numero}. ${a.actividad.nombre.slice(0, 28)}`,
          valor: a.diasAplazados,
        })),
        10,
      )}
    />
  )
}

export function DonaEstadoTrabajo({ actividades }: { actividades: DesempenoActividad[] }) {
  const conteo = contarPor(actividades, (a) => a.estadoTrabajo)
  return (
    <Figura titulo="Estado declarado por el equipo" descripcion="Ultimo estado reportado en cada actividad.">
      <Dona
        porciones={conteo.map((c) => ({
          etiqueta: c.clave,
          valor: c.valor,
          color: COLOR_REPORTE[c.clave]?.fg ?? '#94A3B8',
        }))}
        etiquetaCentro="actividades"
      />
    </Figura>
  )
}
