/**
 * Portada del tablero general. Responde, en este orden, lo que una direccion
 * pregunta al abrirlo:
 *  1. ¿Como va la cartera?          → lectura en frases + salud por proyecto.
 *  2. ¿Que requiere atencion hoy?   → lista priorizada, con responsable y enlace.
 *  3. ¿En que esta cada persona?    → actividad actual de todo el equipo.
 * Las tablas de detalle quedan en las demas pestanas.
 */

import { Link } from 'react-router-dom'
import Card from '@/components/Card'
import Progreso from '@/components/Progreso'
import { BarrasAgrupadas, Figura } from '@/components/charts'
import type { FilaPortafolio } from '@/app/usePortafolio'
import { desempenoPorPersona, desempenoProyecto, type DesempenoPersona } from '@/domain/desempeno'
import { diffDias, formatearFecha } from '@/domain/fechas'
import { monedaCorta } from '@/lib/formato'
import { Avatar, Puntaje, haceCuanto } from '@/modules/seguimiento/comunes'

type Salud = 'bien' | 'riesgo' | 'mal'

const SALUD: Record<Salud, { texto: string; fg: string; bg: string; borde: string }> = {
  bien: { texto: 'Al dia', fg: '#166534', bg: '#DCFCE7', borde: '#22C55E' },
  riesgo: { texto: 'En riesgo', fg: '#92400E', bg: '#FEF3C7', borde: '#F59E0B' },
  mal: { texto: 'Atrasado', fg: '#991B1B', bg: '#FEE2E2', borde: '#EF4444' },
}

interface Vista {
  f: FilaPortafolio
  salud: Salud
  brecha: number
  retrasadas: number
  riesgosAltos: number
  hitosVencidos: number
  personas: DesempenoPersona[]
  indiceEquipo: number | null
  ultimoReporte: string | null
}

function evaluar(f: FilaPortafolio): Vista {
  const r = f.resumen
  const personas = desempenoPorPersona(f.datos, r)
  const dp = desempenoProyecto(f.datos, personas)
  const riesgosAltos = r.riesgos.filter((x) => x.nivel === 'Alto' || x.nivel === 'Critico').length
  const hitosVencidos = r.hitos.filter((h) => h.vencido).length
  const salud: Salud =
    r.desviacion.nivel === 'ATENCION' || hitosVencidos > 0
      ? 'mal'
      : r.desviacion.nivel === 'Precaucion' || r.retrasadas.length > 0 || riesgosAltos > 0
        ? 'riesgo'
        : 'bien'
  return {
    f,
    salud,
    brecha: r.desviacion.puntos,
    retrasadas: r.retrasadas.length,
    riesgosAltos,
    hitosVencidos,
    personas,
    indiceEquipo: personas.some((p) => p.asignadas) ? dp.indiceEquipo : null,
    ultimoReporte: f.datos.seguimiento?.[0]?.fecha ?? null,
  }
}

interface Alerta {
  clave: string
  peso: number
  tono: Salud
  titulo: string
  detalle: string
  proyecto: FilaPortafolio['proyecto']
  quien?: string
  enlace: string
}

function alertasDe(v: Vista): Alerta[] {
  const p = v.f.proyecto
  const corte = p.fechaCorte
  const base = `/proyectos/${p.id}`
  const out: Alerta[] = []
  for (const a of v.f.resumen.retrasadas) {
    const dias = a.fechaFin ? Math.max(0, diffDias(a.fechaFin, corte)) : 0
    out.push({
      clave: `a-${p.id}-${a.id}`,
      peso: 50 + Math.min(40, dias) + (a.esCritica ? 30 : 0),
      tono: a.esCritica || dias > 15 ? 'mal' : 'riesgo',
      titulo: `${a.numero}. ${a.nombre}`,
      detalle: `${dias > 0 ? `Vencio hace ${dias} dia(s)` : 'Va por debajo de lo esperado'} · ${a.avance} % de ${a.avanceEsperado} %${a.esCritica ? ' · ruta critica' : ''}`,
      proyecto: p,
      quien: a.responsableNombre,
      enlace: `${base}/cronograma`,
    })
  }
  for (const r of v.f.resumen.riesgos.filter((x) => x.nivel === 'Critico' || x.nivel === 'Alto')) {
    out.push({
      clave: `r-${p.id}-${r.id}`,
      peso: r.nivel === 'Critico' ? 85 : 60,
      tono: r.nivel === 'Critico' ? 'mal' : 'riesgo',
      titulo: `Riesgo ${(r.nivel ?? '').toLowerCase()}: ${r.descripcion}`,
      detalle: `Severidad ${r.severidad ?? '—'}`,
      proyecto: p,
      quien: r.responsableNombre,
      enlace: `${base}/riesgos`,
    })
  }
  for (const h of v.f.resumen.hitos.filter((x) => x.vencido)) {
    out.push({
      clave: `h-${p.id}-${h.id}`,
      peso: 90,
      tono: 'mal',
      titulo: `Hito vencido: ${h.descripcion}`,
      detalle: `Debia cumplirse el ${formatearFecha(h.fechaProgramada)}`,
      proyecto: p,
      quien: h.responsableNombre,
      enlace: `${base}/hitos`,
    })
  }
  for (const per of v.personas) {
    const act = per.actividadActual
    if (act?.estadoTrabajo === 'Bloqueada')
      out.push({
        clave: `b-${p.id}-${per.miembro.id}`,
        peso: 80,
        tono: 'mal',
        titulo: `Bloqueo: ${act.nombre}`,
        detalle: act.ultimoReporteNota || 'Reportada como bloqueada',
        proyecto: p,
        quien: per.miembro.nombre,
        enlace: `${base}/seguimiento`,
      })
    else if (
      act &&
      per.diasSinReportar != null &&
      per.diasSinReportar > 10 &&
      (act.avanceEsperado > 0 || act.avance > 0) &&
      act.avance < 100
    )
      out.push({
        clave: `s-${p.id}-${per.miembro.id}`,
        peso: 30 + Math.min(20, per.diasSinReportar),
        tono: 'riesgo',
        titulo: `${per.miembro.nombre} lleva ${per.diasSinReportar} dias sin reportar`,
        detalle: `Esta en: ${act.nombre}`,
        proyecto: p,
        quien: per.miembro.nombre,
        enlace: `${base}/seguimiento`,
      })
  }
  return out
}

function lectura(vistas: Vista[]): { tono: Salud; texto: string }[] {
  const n = vistas.length
  const mal = vistas.filter((v) => v.salud === 'mal')
  const riesgo = vistas.filter((v) => v.salud === 'riesgo')
  const retrasadas = vistas.reduce((s, v) => s + v.retrasadas, 0)
  const frases: { tono: Salud; texto: string }[] = []
  frases.push(
    mal.length === 0 && riesgo.length === 0
      ? { tono: 'bien', texto: `Los ${n} proyecto(s) van al dia.` }
      : {
          tono: mal.length ? 'mal' : 'riesgo',
          texto: `De ${n} proyecto(s), ${mal.length ? `${mal.length} va(n) atrasado(s) (${mal.map((v) => v.f.proyecto.codigo).join(', ')})` : ''}${mal.length && riesgo.length ? ' y ' : ''}${riesgo.length ? `${riesgo.length} en riesgo (${riesgo.map((v) => v.f.proyecto.codigo).join(', ')})` : ''}.`,
        },
  )
  if (retrasadas) {
    const peor = [...vistas].sort((a, b) => b.retrasadas - a.retrasadas)[0]
    frases.push({
      tono: retrasadas > 5 ? 'mal' : 'riesgo',
      texto: `${retrasadas} actividad(es) retrasada(s); la mayor parte en ${peor.f.proyecto.codigo} (${peor.retrasadas}).`,
    })
  }
  const peorBrecha = [...vistas].sort((a, b) => a.brecha - b.brecha)[0]
  if (peorBrecha && peorBrecha.brecha < 0)
    frases.push({
      tono: peorBrecha.salud,
      texto: `${peorBrecha.f.proyecto.codigo} va ${Math.abs(peorBrecha.brecha).toFixed(1)} puntos por debajo de lo planeado a la fecha.`,
    })
  const todas = vistas.flatMap((v) => v.personas.filter((p) => p.asignadas > 0))
  if (todas.length) {
    const mejor = [...todas].sort((a, b) => b.compuesto - a.compuesto)[0]
    const bajos = todas.filter((p) => p.compuesto < 60).length
    frases.push({
      tono: bajos ? 'riesgo' : 'bien',
      texto: `Mejor desempeno: ${mejor.miembro.nombre} (${mejor.compuesto}).${bajos ? ` ${bajos} persona(s) por debajo de 60.` : ''}`,
    })
  }
  return frases
}

export default function ResumenCartera({ filas }: { filas: FilaPortafolio[] }) {
  const vistas = filas.map(evaluar).sort((a, b) => ['mal', 'riesgo', 'bien'].indexOf(a.salud) - ['mal', 'riesgo', 'bien'].indexOf(b.salud))
  const alertas = vistas.flatMap(alertasDe).sort((a, b) => b.peso - a.peso)
  const frases = lectura(vistas)

  const enCurso = vistas
    .flatMap((v) => v.personas.filter((p) => p.actividadActual).map((p) => ({ p, v })))
    .sort((a, b) => (a.p.actividadActual!.desviacion ?? 0) - (b.p.actividadActual!.desviacion ?? 0))

  return (
    <div className="hg-pila">
      <Card titulo="Lectura de la cartera" subtitulo="Lo esencial, en frases. Calculado a la fecha de corte de cada proyecto.">
        <ul className="hg-lectura">
          {frases.map((x, i) => (
            <li key={i}>
              <span className="hg-lectura__punto" style={{ background: SALUD[x.tono].borde }} />
              {x.texto}
            </li>
          ))}
        </ul>
      </Card>

      <div className="hg-salud-grid">
        {vistas.map((v) => (
          <TarjetaSalud key={v.f.proyecto.id} v={v} />
        ))}
      </div>

      <div className="hg-grid" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', gap: 16 }}>
        <Card
          titulo="Requiere atencion"
          subtitulo={alertas.length ? `${alertas.length} asunto(s), de lo mas urgente a lo menos.` : 'Nada pendiente de atencion.'}
        >
          {alertas.length === 0 ? (
            <p className="hg-t-sm hg-t-sec">Sin retrasos, riesgos altos, hitos vencidos ni bloqueos.</p>
          ) : (
            <ul className="hg-alertas">
              {alertas.slice(0, 10).map((a) => (
                <li key={a.clave} className="hg-alerta" style={{ borderLeftColor: SALUD[a.tono].borde }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link to={a.enlace} className="hg-t-sm hg-t-bold hg-alerta__titulo">
                      {a.titulo}
                    </Link>
                    <div className="hg-t-xs hg-t-sec">{a.detalle}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="hg-t-xs hg-t-bold">{a.proyecto.codigo}</div>
                    {a.quien && <div className="hg-t-xs hg-t-ter">{a.quien}</div>}
                  </div>
                </li>
              ))}
              {alertas.length > 10 && (
                <li className="hg-t-xs hg-t-ter" style={{ padding: '6px 2px' }}>
                  Y {alertas.length - 10} mas: ver cada proyecto.
                </li>
              )}
            </ul>
          )}
        </Card>

        <Card titulo="En que esta cada persona" subtitulo="Actividad actual de quienes tienen trabajo abierto; primero quien va mas atrasado.">
          {enCurso.length === 0 ? (
            <p className="hg-t-sm hg-t-sec">Nadie tiene actividades abiertas.</p>
          ) : (
            <ul className="hg-ahora">
              {enCurso.slice(0, 12).map(({ p, v }) => {
                const a = p.actividadActual!
                return (
                  <li key={`${v.f.proyecto.id}-${p.miembro.id}`}>
                    <Avatar nombre={p.miembro.nombre} id={p.miembro.id} tamano={30} lider={p.esLider} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="hg-fila" style={{ justifyContent: 'space-between', gap: 6, flexWrap: 'nowrap' }}>
                        <span className="hg-t-sm hg-t-bold hg-truncar">{p.miembro.nombre}</span>
                        <span className="hg-t-xs hg-t-ter" style={{ flexShrink: 0 }}>
                          {v.f.proyecto.codigo}
                        </span>
                      </div>
                      <div className="hg-t-xs hg-t-sec hg-truncar" title={a.nombre}>
                        {a.nombre}
                      </div>
                      <Progreso valor={a.avance} meta={a.avanceEsperado} alto={5} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {enCurso.length > 12 && (
            <div className="hg-t-xs hg-t-ter" style={{ marginTop: 8 }}>
              Y {enCurso.length - 12} persona(s) mas. Vea el seguimiento de cada proyecto.
            </div>
          )}
        </Card>
      </div>

      <Card
        titulo="Avance real frente a lo planeado"
        subtitulo="Si la barra azul queda por debajo de la gris, el proyecto va atrasado."
      >
        <Figura
          leyenda={[
            { etiqueta: 'Avance real', color: '#3B82F6' },
            { etiqueta: 'Esperado a la fecha', color: '#CBD5E1' },
          ]}
        >
          <BarrasAgrupadas
            grupos={vistas.map((v) => ({
              etiqueta: v.f.proyecto.codigo,
              valores: [v.f.resumen.avancePonderado, v.f.resumen.avanceEsperado],
            }))}
            series={[
              { nombre: 'Avance real', color: '#3B82F6' },
              { nombre: 'Esperado a la fecha', color: '#CBD5E1' },
            ]}
            formato={(n) => `${Math.round(n)} %`}
            alto={220}
          />
        </Figura>
      </Card>
    </div>
  )
}

function TarjetaSalud({ v }: { v: Vista }) {
  const { f } = v
  const s = SALUD[v.salud]
  // Proyectos anteriores a los cargos: el lider solo figura por nombre en la ficha.
  const lider =
    v.personas.find((p) => p.esLider) ??
    v.personas.find((p) => f.proyecto.liderNombre && p.miembro.nombre === f.proyecto.liderNombre)
  const liderNombre = lider?.miembro.nombre ?? f.proyecto.liderNombre
  const evm = f.analisis.evm
  const ejecutado = evm.presupuestoTotal ? Math.round((evm.costoReal / evm.presupuestoTotal) * 100) : null
  return (
    <div className="hg-salud" style={{ borderTopColor: s.borde }}>
      <div className="hg-fila" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <Link to={`/proyectos/${f.proyecto.id}/dashboard`} className="hg-t-bold">
            {f.proyecto.codigo}
          </Link>
          <div className="hg-t-xs hg-t-sec hg-salud__nombre" title={f.proyecto.nombre}>
            {f.proyecto.nombre}
          </div>
        </div>
        <span className="hg-salud__estado" style={{ color: s.fg, background: s.bg }}>
          {s.texto}
        </span>
      </div>

      <div>
        <div className="hg-fila" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <span className="hg-t-sm">
            <strong style={{ fontSize: 22 }}>{Math.round(f.resumen.avancePonderado)} %</strong>{' '}
            <span className="hg-t-ter">de avance</span>
          </span>
          <span className="hg-t-xs" style={{ color: v.brecha < 0 ? s.fg : '#166534' }}>
            {v.brecha >= 0 ? '+' : ''}
            {v.brecha.toFixed(1)} pts vs. plan ({Math.round(f.resumen.avanceEsperado)} %)
          </span>
        </div>
        <Progreso valor={f.resumen.avancePonderado} meta={f.resumen.avanceEsperado} alto={8} />
      </div>

      <div className="hg-salud__cifras">
        <Cifra valor={v.retrasadas} etiqueta="retrasadas" alerta={v.retrasadas > 0} />
        <Cifra valor={v.riesgosAltos} etiqueta="riesgos altos" alerta={v.riesgosAltos > 0} />
        <Cifra valor={v.hitosVencidos} etiqueta="hitos vencidos" alerta={v.hitosVencidos > 0} />
        <Cifra valor={f.resumen.diasRestantes} etiqueta="dias restantes" />
      </div>

      <div className="hg-fila" style={{ justifyContent: 'space-between', gap: 8 }}>
        <div className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap', minWidth: 0 }}>
          {liderNombre ? (
            <>
              <Avatar nombre={liderNombre} id={lider?.miembro.id ?? liderNombre} tamano={28} lider />
              <div style={{ minWidth: 0 }}>
                <div className="hg-t-xs hg-t-ter">Lider</div>
                <div className="hg-t-sm hg-truncar">{liderNombre}</div>
              </div>
            </>
          ) : (
            <span className="hg-t-xs" style={{ color: '#B45309' }}>
              Sin lider asignado
            </span>
          )}
        </div>
        <div className="hg-avatares">
          {v.personas
            .filter((p) => p !== lider)
            .slice(0, 6)
            .map((p) => (
              <Avatar key={p.miembro.id} nombre={p.miembro.nombre} id={p.miembro.id} tamano={24} />
            ))}
          {v.personas.length > 7 && <span className="hg-t-xs hg-t-ter">+{v.personas.length - 7}</span>}
        </div>
      </div>

      <div className="hg-salud__pie">
        <span title="Desempeno del equipo: 60 % ejecucion + 40 % calificacion del lider">
          Equipo <Puntaje valor={v.indiceEquipo} tamano={15} />
        </span>
        <span>
          Gasto {ejecutado != null ? `${ejecutado} %` : '—'} de {monedaCorta(evm.presupuestoTotal)}
        </span>
        <span>{v.ultimoReporte ? `Reporte ${haceCuanto(v.ultimoReporte)}` : 'Sin reportes'}</span>
      </div>

      <div className="hg-fila" style={{ gap: 6 }}>
        <Link className="hg-enlace-boton" to={`/proyectos/${f.proyecto.id}/dashboard`}>
          Tablero
        </Link>
        <Link className="hg-enlace-boton" to={`/proyectos/${f.proyecto.id}/seguimiento`}>
          Equipo en vivo
        </Link>
        <Link className="hg-enlace-boton" to={`/proyectos/${f.proyecto.id}/cronograma`}>
          Cronograma
        </Link>
      </div>
    </div>
  )
}

function Cifra({ valor, etiqueta, alerta }: { valor: number; etiqueta: string; alerta?: boolean }) {
  return (
    <div className="hg-salud__cifra">
      <b style={alerta ? { color: '#DC2626' } : undefined}>{valor}</b>
      <span>{etiqueta}</span>
    </div>
  )
}

