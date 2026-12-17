/**
 * Piezas compartidas por el seguimiento del equipo y el desempeno: avatar,
 * insignias de cargo y estado, y formato de tiempo relativo.
 */

import Badge from '@/components/Badge'
import { IconCorona } from '@/components/icons'
import { iniciales } from '@/lib/formato'
import { COLOR_REPORTE, COLOR_SEMAFORO, semaforo } from '@/domain/desempeno'

const PALETA = ['#6366F1', '#0891B2', '#DB2777', '#CA8A04', '#15803D', '#7C3AED', '#EA580C', '#0D9488', '#B91C1C']

export function colorPersona(id: string): string {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETA[h % PALETA.length]
}

export function Avatar({
  nombre,
  id,
  color,
  tamano = 36,
  lider,
}: {
  nombre: string
  id: string
  color?: string
  tamano?: number
  lider?: boolean
}) {
  return (
    <div
      className="hg-avatar-p"
      style={{ width: tamano, height: tamano, fontSize: tamano * 0.38, background: color ?? colorPersona(nombre || id) }}
      title={lider ? `${nombre} · Lider del proyecto` : nombre}
    >
      {iniciales(nombre || '?')}
      {lider && (
        <span className="hg-avatar-p__corona" aria-label="Lider del proyecto">
          <IconCorona size={Math.max(12, tamano * 0.38)} />
        </span>
      )}
    </div>
  )
}

export function BadgeRol({ rol, lider }: { rol?: string; lider?: boolean }) {
  if (lider) {
    return (
      <Badge fg="#854D0E" bg="#FEF9C3" titulo="Lider del proyecto">
        Lider de proyecto
      </Badge>
    )
  }
  if (!rol) return null
  return (
    <Badge fg="#3730A3" bg="#E0E7FF">
      {rol}
    </Badge>
  )
}

export function BadgeTipo({ tipo }: { tipo: string }) {
  const c = COLOR_REPORTE[tipo] ?? { fg: '#475569', bg: '#F1F5F9' }
  return (
    <Badge fg={c.fg} bg={c.bg} punto>
      {tipo}
    </Badge>
  )
}

export function Puntaje({ valor, tamano }: { valor: number | null; tamano?: number }) {
  if (valor == null) return <span className="hg-t-ter hg-t-sm">—</span>
  return (
    <span className="hg-puntaje" style={{ color: COLOR_SEMAFORO[semaforo(valor)], fontSize: tamano }}>
      {valor}
    </span>
  )
}

export function haceCuanto(iso: string): string {
  const ms = Date.now() - Date.parse(iso)
  const min = Math.round(ms / 60000)
  if (min < 1) return 'hace un momento'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ayer' : `hace ${d} dias`
}
