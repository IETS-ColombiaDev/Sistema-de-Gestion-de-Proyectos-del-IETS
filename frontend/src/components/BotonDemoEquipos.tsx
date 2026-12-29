/**
 * Boton "Cargar demo de equipos": deja el entorno local con el directorio de
 * personal (planta + contratistas ficticios) y dos proyectos con lider,
 * cargos, seguimiento y calificaciones. Reemplaza todo lo existente, por eso
 * pide confirmacion.
 */

import { useState } from 'react'
import Button from './Button'
import { ModalConfirmacion } from './ui/Modal'
import { useToast } from './Toast'
import { IconEquipo } from './icons'
import { backendSolicitado } from '@/data/backend'

export default function BotonDemoEquipos({ variante = 'outline' }: { variante?: 'outline' | 'primary' | 'secondary' }) {
  const toast = useToast()
  const [confirmar, setConfirmar] = useState(false)
  const [cargando, setCargando] = useState(false)

  // Solo tiene sentido en el entorno local de demostracion.
  if (backendSolicitado() !== 'local') return null

  const cargar = async () => {
    setConfirmar(false)
    setCargando(true)
    try {
      const { cargarDemoSeguimiento } = await import('@/data/demoSeguimiento')
      const r = await cargarDemoSeguimiento()
      toast.exito(
        `Demo cargada: ${r.proyectos} proyectos, ${r.personas} personas, ${r.reportes} reportes y ${r.calificaciones} calificaciones.`,
      )
      // Los contextos ya leyeron el entorno anterior: se recarga limpio.
      setTimeout(() => window.location.assign('/proyectos'), 600)
    } catch (e) {
      toast.error((e as Error).message)
      setCargando(false)
    }
  }

  return (
    <>
      <Button variante={variante} icono={<IconEquipo size={15} />} cargando={cargando} onClick={() => setConfirmar(true)}>
        Cargar demo de equipos
      </Button>
      <ModalConfirmacion
        abierto={confirmar}
        titulo="Cargar demo de equipos y desempeno"
        variante="primary"
        textoConfirmar="Reemplazar y cargar demo"
        mensaje={
          <>
            Se <strong>reemplaza toda la informacion local</strong> por: el directorio de personal (personal de planta
            del instituto y contratistas ficticios) y <strong>2 proyectos demo</strong> —el proyecto de referencia y una
            guia de practica clinica— con lider, cargos, reportes de seguimiento (avances, aplazamientos,
            reformulaciones) y calificaciones del lider.
          </>
        }
        onConfirmar={() => void cargar()}
        onCerrar={() => setConfirmar(false)}
      />
    </>
  )
}

/**
 * Boton "Cargar datos de prueba del equipo": llena el grupo desarrollador del
 * proyecto actual (personas, responsables, avances, reportes y calificaciones)
 * sin tocar los demas proyectos.
 */
export function BotonDemoEquipoProyecto({
  proyectoId,
  variante = 'outline',
  tamano,
}: {
  proyectoId: string
  variante?: 'outline' | 'primary' | 'secondary'
  tamano?: 'sm'
}) {
  const toast = useToast()
  const [confirmar, setConfirmar] = useState(false)
  const [cargando, setCargando] = useState(false)

  if (backendSolicitado() !== 'local') return null

  const cargar = async () => {
    setConfirmar(false)
    setCargando(true)
    try {
      const { cargarDemoEquipoProyecto } = await import('@/data/demoSeguimiento')
      const r = await cargarDemoEquipoProyecto(proyectoId)
      toast.exito(
        `Datos de prueba cargados: ${r.personas} personas, ${r.actividades} actividades, ${r.reportes} reportes y ${r.calificaciones} calificaciones.`,
      )
      setTimeout(() => window.location.reload(), 600)
    } catch (e) {
      toast.error((e as Error).message)
      setCargando(false)
    }
  }

  return (
    <>
      <Button
        variante={variante}
        tamano={tamano}
        icono={<IconEquipo size={15} />}
        cargando={cargando}
        onClick={() => setConfirmar(true)}
      >
        Cargar datos de prueba del equipo
      </Button>
      <ModalConfirmacion
        abierto={confirmar}
        titulo="Cargar datos de prueba del equipo desarrollador"
        variante="primary"
        textoConfirmar="Cargar datos de prueba"
        mensaje={
          <>
            En <strong>este proyecto</strong> se designan personas del directorio (nombres y cargos del personal de
            planta y contratistas ficticios) en los perfiles vacios —o se crea un equipo base si no hay—, se reparten
            responsables, se simula el avance de lo ya iniciado y se <strong>reemplazan</strong> los reportes de
            seguimiento y las calificaciones. Los demas proyectos no se tocan.
          </>
        }
        onConfirmar={() => void cargar()}
        onCerrar={() => setConfirmar(false)}
      />
    </>
  )
}
