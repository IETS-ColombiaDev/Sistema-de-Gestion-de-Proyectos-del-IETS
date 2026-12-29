/**
 * Bandeja de no conformidades (ISO 9001:2015 §10.2 y §10.3).
 *
 * Cada aplazamiento o reformulacion llega aqui automaticamente como no
 * conformidad ABIERTA. El lider, el gestor o el administrador la tratan:
 *  - Justificar: la causa no es atribuible a la persona → no descuenta puntos.
 *  - Oportunidad de mejora: la falla fue real y se convierte en una mejora del
 *    proceso → descuenta la mitad.
 * Quien no tiene el permiso ve la bandeja en modo lectura.
 */

import { useState } from 'react'
import Card from '@/components/Card'
import Button from '@/components/Button'
import Badge from '@/components/Badge'
import Modal from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/Toast'
import { IconAdvertencia } from '@/components/icons'
import { formatearFecha } from '@/domain/fechas'
import {
  COLOR_ESTADO_NC,
  DISCLAIMER_ISO,
  estadoNC,
  noConformidades,
  PENALIZACION_SEGUN_ESTADO,
} from '@/domain/calidad'
import type { ReporteSeguimiento, TratamientoNoConformidad } from '@/domain/types'
import { tratarNoConformidad } from '@/data/seguimiento'
import { BadgeTipo } from './comunes'

type Tipo = TratamientoNoConformidad['tipo']

const TEXTO_TIPO: Record<Tipo, { titulo: string; ayuda: string; placeholder: string; boton: string }> = {
  Justificada: {
    titulo: 'Justificar la no conformidad',
    ayuda: 'La causa no es atribuible al responsable (dependencia externa, fuerza mayor, decision del cliente). No descuenta puntos.',
    placeholder: '¿Por que el aplazamiento o la reformulacion esta justificado? Evidencia o soporte.',
    boton: 'Justificar',
  },
  'Oportunidad de mejora': {
    titulo: 'Aplicar una oportunidad de mejora (ISO 9001:2015 §10.3)',
    ayuda: 'La falla fue real y se convierte en una mejora del proceso. Descuenta la mitad de los puntos.',
    placeholder: '¿Que mejora del proceso se aplica, quien la lidera y para cuando?',
    boton: 'Aplicar oportunidad de mejora',
  },
}

export default function NoConformidades({
  reportes,
  puedeTratar,
  usuarioNombre,
  miembroId,
  compacto,
}: {
  reportes: ReporteSeguimiento[]
  /** Lider, gestor o administrador. */
  puedeTratar: boolean
  usuarioNombre: string
  /** Si se indica, solo las de esa persona. */
  miembroId?: string
  compacto?: boolean
}) {
  const toast = useToast()
  const [tratando, setTratando] = useState<{ r: ReporteSeguimiento; tipo: Tipo } | null>(null)
  const [texto, setTexto] = useState('')
  const [guardando, setGuardando] = useState(false)

  const ncs = noConformidades(reportes)
    .filter((r) => !miembroId || r.miembroId === miembroId)
    .sort((a, b) => Number(estadoNC(a) !== 'Abierta') - Number(estadoNC(b) !== 'Abierta') || b.fecha.localeCompare(a.fecha))
  const abiertas = ncs.filter((r) => estadoNC(r) === 'Abierta').length

  if (ncs.length === 0 && compacto) return null

  const guardar = async () => {
    if (!tratando) return
    setGuardando(true)
    try {
      await tratarNoConformidad(tratando.r, tratando.tipo, texto, usuarioNombre)
      toast.exito(
        tratando.tipo === 'Justificada'
          ? 'No conformidad justificada: ya no descuenta puntos.'
          : 'Oportunidad de mejora registrada: el descuento se reduce a la mitad.',
      )
      setTratando(null)
      setTexto('')
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card
      titulo={
        <span className="hg-fila" style={{ gap: 6 }}>
          <IconAdvertencia size={16} /> No conformidades
          {abiertas > 0 && (
            <Badge fg="#B91C1C" bg="#FEE2E2" punto>
              {abiertas} por tratar
            </Badge>
          )}
        </span>
      }
      subtitulo={
        puedeTratar
          ? 'Aplazamientos y reformulaciones. Justifiquelas o conviertalas en oportunidad de mejora.'
          : 'Aplazamientos y reformulaciones. Las trata el lider, el gestor o el administrador.'
      }
    >
      {ncs.length === 0 ? (
        <p className="hg-t-sm hg-t-sec">Sin no conformidades registradas.</p>
      ) : (
        <div className="hg-muro" style={{ maxHeight: compacto ? 280 : 420 }}>
          {ncs.map((r) => {
            const estado = estadoNC(r)
            const c = COLOR_ESTADO_NC[estado]
            return (
              <div key={r.id} className="hg-muro__item" style={{ display: 'block' }}>
                <div className="hg-fila" style={{ gap: 6, justifyContent: 'space-between' }}>
                  <span className="hg-fila" style={{ gap: 6 }}>
                    <Badge fg={c.fg} bg={c.bg} punto>
                      {estado}
                    </Badge>
                    <BadgeTipo tipo={r.tipo} />
                    {!miembroId && <span className="hg-t-sm hg-t-bold">{r.miembroNombre}</span>}
                  </span>
                  <span className="hg-t-xs hg-t-ter">
                    {formatearFecha(r.fecha.slice(0, 10))} · −{PENALIZACION_SEGUN_ESTADO[estado]} pts
                  </span>
                </div>
                <div className="hg-t-xs hg-t-sec" style={{ marginTop: 3 }}>
                  {r.actividadNombre}
                  {r.tipo === 'Aplazada' && r.fechaFinAnterior && (
                    <>
                      {' '}
                      · fin {formatearFecha(r.fechaFinAnterior)} → {formatearFecha(r.fechaFinNueva ?? null)}
                    </>
                  )}
                </div>
                {r.nota && <div className="hg-t-xs" style={{ marginTop: 2 }}>Motivo: {r.nota}</div>}
                {r.noConformidad?.accionCorrectiva && (
                  <div className="hg-t-xs" style={{ marginTop: 2 }}>
                    Accion correctiva: {r.noConformidad.accionCorrectiva}
                  </div>
                )}
                {r.noConformidad?.clausulas && (
                  <div className="hg-t-xs hg-t-ter" style={{ marginTop: 2 }}>{r.noConformidad.clausulas}</div>
                )}
                {r.noConformidad?.tratamiento && (
                  <div className="hg-t-xs" style={{ marginTop: 4, padding: '4px 8px', background: c.bg, borderRadius: 6 }}>
                    <strong style={{ color: c.fg }}>{r.noConformidad.tratamiento.tipo}</strong> por{' '}
                    {r.noConformidad.tratamiento.tratadoPor} ({formatearFecha(r.noConformidad.tratamiento.tratadoEn.slice(0, 10))}):{' '}
                    {r.noConformidad.tratamiento.texto}
                  </div>
                )}
                {puedeTratar && estado === 'Abierta' && (
                  <div className="hg-fila no-print" style={{ gap: 6, marginTop: 6 }}>
                    <Button tamano="sm" variante="secondary" onClick={() => setTratando({ r, tipo: 'Justificada' })}>
                      Justificar
                    </Button>
                    <Button tamano="sm" variante="primary" onClick={() => setTratando({ r, tipo: 'Oportunidad de mejora' })}>
                      Oportunidad de mejora
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      <p className="hg-t-xs hg-t-ter" style={{ marginTop: 'var(--sp-sm)' }}>
        <em>{DISCLAIMER_ISO}</em>
      </p>

      <Modal
        abierto={tratando !== null}
        titulo={tratando ? TEXTO_TIPO[tratando.tipo].titulo : ''}
        subtitulo={tratando ? `${tratando.r.miembroNombre} · ${tratando.r.actividadNombre}` : undefined}
        onCerrar={() => setTratando(null)}
        pie={
          <>
            <Button variante="secondary" onClick={() => setTratando(null)}>
              Cancelar
            </Button>
            <Button variante="primary" cargando={guardando} disabled={!texto.trim()} onClick={() => void guardar()}>
              {tratando ? TEXTO_TIPO[tratando.tipo].boton : ''}
            </Button>
          </>
        }
      >
        {tratando && (
          <div className="hg-pila">
            <p className="hg-t-sm hg-t-sec" style={{ margin: 0 }}>
              {TEXTO_TIPO[tratando.tipo].ayuda}
            </p>
            <Textarea
              label={tratando.tipo === 'Justificada' ? 'Justificacion' : 'Oportunidad de mejora'}
              requerido
              anchoCompleto
              rows={3}
              value={texto}
              placeholder={TEXTO_TIPO[tratando.tipo].placeholder}
              onChange={(e) => setTexto(e.target.value)}
            />
            <p className="hg-t-xs hg-t-ter" style={{ margin: 0 }}>
              Queda registrado en la auditoria del proyecto. <em>{DISCLAIMER_ISO}</em>
            </p>
          </div>
        )}
      </Modal>
    </Card>
  )
}
