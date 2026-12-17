/**
 * Contexto de proyecto: carga los datos, ejecuta el motor de calculo y expone
 * el resumen, los indicadores y las alertas a todos los modulos.
 *
 * El calculo es derivado y se recompone en memoria a partir de los datos fuente
 * (principio: un tablero nunca se corrige, se corrige el dato). El "recalculo"
 * explicito que ofrece la interfaz sirve para levantar la marca de datos
 * desactualizados y para dejar una instantanea por fecha de corte.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useParams } from 'react-router-dom'
import { construirAlertas } from '@/domain/alertas'
import { calcularIndicadores } from '@/domain/indicadores'
import { resumirProyecto, type ResumenProyecto } from '@/domain/reglas'
import { analizarCostos, type AnalisisCostos } from '@/domain/evm'
import {
  cargarDatosProyecto,
  guardarSnapshot,
  limpiarRecalculoPendiente,
  listarSnapshots,
  obtenerCatalogoIndicadores,
  obtenerListas,
  obtenerParametros,
  registrarEventoSimple,
} from '@/data/repo'
import { moneda } from '@/lib/formato'
import { obtenerAdaptador } from '@/data/backend'
import { rutas } from '@/data/adapter'
import type {
  Alerta,
  DatosProyecto,
  DefinicionIndicador,
  ListaControlada,
  Parametros,
  ResultadoIndicador,
  Snapshot,
} from '@/domain/types'

interface EstadoProyecto {
  proyectoId: string
  datos: DatosProyecto | null
  resumen: ResumenProyecto | null
  indicadores: ResultadoIndicador[]
  catalogoIndicadores: DefinicionIndicador[]
  alertas: Alerta[]
  parametros: Parametros | null
  listas: ListaControlada[]
  /** Instantaneas por fecha de corte: la serie historica real del proyecto. */
  instantaneas: Snapshot[]
  /**
   * Valor ganado y costos. Se calcula una sola vez aqui para que el dashboard,
   * el tablero y el modulo de costos no puedan mostrar cifras distintas.
   */
  analisis: AnalisisCostos | null
  cargando: boolean
  error: string | null
  /** Momento de la ultima lectura de datos: alimenta el indicador "en vivo". */
  actualizadoEn: Date | null
  recargar: () => Promise<void>
  recalcular: () => Promise<void>
}

const Ctx = createContext<EstadoProyecto | null>(null)

export function ProyectoProvider({ children }: { children: ReactNode }) {
  const { proyectoId = '' } = useParams()
  const [datos, setDatos] = useState<DatosProyecto | null>(null)
  const [parametros, setParametros] = useState<Parametros | null>(null)
  const [listas, setListas] = useState<ListaControlada[]>([])
  const [catalogoIndicadores, setCatalogo] = useState<DefinicionIndicador[]>([])
  const [instantaneas, setInstantaneas] = useState<Snapshot[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null)

  const cargar = useCallback(async (silencioso: boolean) => {
    if (!proyectoId) return
    if (!silencioso) setCargando(true)
    setError(null)
    try {
      const [d, p, l, c, s] = await Promise.all([
        cargarDatosProyecto(proyectoId),
        obtenerParametros(),
        obtenerListas(),
        obtenerCatalogoIndicadores(),
        listarSnapshots(proyectoId),
      ])
      if (!d) {
        setError('El proyecto no existe o fue eliminado.')
        setDatos(null)
      } else {
        setDatos(d)
      }
      setParametros(p)
      setListas(l)
      setCatalogo(c)
      setInstantaneas(s)
      setActualizadoEn(new Date())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      if (!silencioso) setCargando(false)
    }
  }, [proyectoId])

  const recargar = useCallback(() => cargar(false), [cargar])

  useEffect(() => {
    void recargar()
  }, [recargar])

  // Tiempo real: cualquier reporte, calificacion o cambio de actividad o de
  // equipo —de esta pestana, de otra o de otro usuario— refresca el proyecto
  // sin parpadeo. Se agrupan los avisos para no recargar una vez por documento.
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!proyectoId) return
    let cancelado = false
    const bajas: (() => void)[] = []
    void obtenerAdaptador().then((ad) => {
      if (cancelado || !ad.suscribir) return
      for (const col of [
        rutas.seguimiento(proyectoId),
        rutas.calificaciones(proyectoId),
        rutas.actividades(proyectoId),
        rutas.equipo(proyectoId),
      ]) {
        let primera = true
        bajas.push(
          ad.suscribir(col, () => {
            // La primera entrega es el estado inicial, que ya se cargo.
            if (primera) {
              primera = false
              return
            }
            if (temporizador.current) clearTimeout(temporizador.current)
            temporizador.current = setTimeout(() => void cargar(true), 350)
          }),
        )
      }
    })
    return () => {
      cancelado = true
      bajas.forEach((b) => b())
      if (temporizador.current) clearTimeout(temporizador.current)
    }
  }, [proyectoId, cargar])

  const resumen = useMemo(
    () => (datos && parametros ? resumirProyecto(datos, parametros) : null),
    [datos, parametros],
  )

  const indicadores = useMemo(
    () =>
      datos && resumen
        ? calcularIndicadores(datos, resumen, catalogoIndicadores.length ? catalogoIndicadores : undefined)
        : [],
    [datos, resumen, catalogoIndicadores],
  )

  const alertas = useMemo(
    () => (datos && resumen ? construirAlertas(datos, resumen) : []),
    [datos, resumen],
  )

  const analisis = useMemo(
    () =>
      datos && resumen
        ? analizarCostos(datos, resumen, instantaneas, {
            moneda: (n) => moneda(n, datos.proyecto.moneda),
          })
        : null,
    [datos, resumen, instantaneas],
  )

  const recalcular = useCallback(async () => {
    if (!datos || !resumen) return
    const p = datos.proyecto
    await guardarSnapshot({
      id: p.fechaCorte,
      proyectoId: p.id,
      fechaCorte: p.fechaCorte,
      creadoEn: new Date().toISOString(),
      creadoPor: p.actualizadoPor,
      indicadores,
      avancePonderado: resumen.avancePonderado,
      avanceEsperado: resumen.avanceEsperado,
      avanceSimple: resumen.avanceSimple,
      desviacion: resumen.desviacion.puntos,
      actividadesPorEstado: Object.fromEntries(
        resumen.distribucion.map((d) => [d.estado || 'Sin estado', d.conteo]),
      ),
      riesgosPorNivel: resumen.riesgos.reduce<Record<string, number>>((acc, r) => {
        if (r.nivel) acc[r.nivel] = (acc[r.nivel] ?? 0) + 1
        return acc
      }, {}),
    })
    await limpiarRecalculoPendiente(p.id)
    await registrarEventoSimple(
      'calcular',
      'proyecto',
      p.nombre,
      p.id,
      `Recalculo de indicadores a la fecha de corte ${p.fechaCorte}`,
    )
    await recargar()
  }, [datos, resumen, indicadores, recargar])

  const valor = useMemo<EstadoProyecto>(
    () => ({
      proyectoId,
      datos,
      resumen,
      indicadores,
      catalogoIndicadores,
      alertas,
      parametros,
      listas,
      instantaneas,
      analisis,
      cargando,
      error,
      actualizadoEn,
      recargar,
      recalcular,
    }),
    [
      actualizadoEn,
      proyectoId,
      datos,
      resumen,
      indicadores,
      catalogoIndicadores,
      alertas,
      parametros,
      listas,
      instantaneas,
      analisis,
      cargando,
      error,
      recargar,
      recalcular,
    ],
  )

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useProyecto(): EstadoProyecto {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useProyecto debe usarse dentro de ProyectoProvider.')
  return ctx
}
