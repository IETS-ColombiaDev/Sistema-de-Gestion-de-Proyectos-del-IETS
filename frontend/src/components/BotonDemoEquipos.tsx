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
