/**
 * Marca una actividad como entregable y define la rubrica con la que se
 * evaluara. La rubrica parte de la lista de chequeo del catalogo para el tipo
 * elegido y se ajusta a ESTE entregable: se pueden quitar criterios, cambiar
 * cuales son obligatorios y agregar criterios especificos.
 */

import { useEffect, useState } from 'react'
import Button from '@/components/Button'
import { Input, Select } from '@/components/ui/Field'
import { obtenerListasChequeo } from '@/data/repo'
import { nuevoId } from '@/data/adapter'
import { listaPara } from '@/domain/entregas'
import { TIPOS_ENTREGA, type Actividad, type ItemChequeo, type ListaChequeo, type TipoEntrega } from '@/domain/types'

type Edicion = Partial<Actividad>

export function rubricaDelCatalogo(tipo: TipoEntrega, listas: ListaChequeo[]): ItemChequeo[] {
  return (listaPara(tipo, listas)?.items ?? []).map((it) => ({ ...it, id: nuevoId('rb') }))
}

export default function EditorEntregable({
  edicion,
  onCambio,
  error,
}: {
  edicion: Edicion
  onCambio: (e: Edicion) => void
  error?: string
}) {
  const [listas, setListas] = useState<ListaChequeo[]>([])
  useEffect(() => {
    void obtenerListasChequeo().then(setListas)
  }, [])

  const activo = Boolean(edicion.esEntregable)
  const tipo = edicion.tipoEntregable ?? 'Entregable'
  const rubrica = edicion.rubrica ?? []
  const setRubrica = (r: ItemChequeo[]) => onCambio({ ...edicion, rubrica: r })
  const cambiarItem = (id: string, c: Partial<ItemChequeo>) =>
    setRubrica(rubrica.map((it) => (it.id === id ? { ...it, ...c } : it)))

  const alternar = (marcado: boolean) => {
    if (!marcado) {
      onCambio({ ...edicion, esEntregable: false })
      return
    }
    onCambio({
      ...edicion,
      esEntregable: true,
      tipoEntregable: tipo,
      // Si ya tenia rubrica (se desmarco y se volvio a marcar) se conserva.
      rubrica: rubrica.length ? rubrica : rubricaDelCatalogo(tipo, listas),
    })
  }

  const cambiarTipo = (t: TipoEntrega) =>
    onCambio({ ...edicion, tipoEntregable: t, rubrica: rubricaDelCatalogo(t, listas) })

  return (
    <div
      className="hg-campo"
      style={{
        border: `1px solid ${activo ? '#86EFAC' : 'var(--c-border, #E2E8F0)'}`,
        background: activo ? 'rgba(22, 163, 74, 0.04)' : undefined,
        borderRadius: 'var(--r-base, 8px)',
        padding: 'var(--sp-sm, 10px)',
      }}
    >
      <label className="hg-check" style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
        <input type="checkbox" checked={activo} onChange={(e) => alternar(e.target.checked)} />
        <span className="hg-t-sm hg-t-bold">✔ Es un entregable</span>
        <span className="hg-t-xs hg-t-ter">— se evaluara con una rubrica especifica</span>
      </label>

      {activo && (
        <div className="hg-pila" style={{ gap: 8, marginTop: 8 }}>
          <div className="hg-grid hg-grid--form">
            <Select
              label="Tipo de entregable"
              requerido
              value={tipo}
              opciones={[...TIPOS_ENTREGA]}
              ayuda="Al cambiar el tipo se carga la rubrica del catalogo para ese tipo."
              onChange={(e) => cambiarTipo(e.target.value as TipoEntrega)}
            />
            <Input
              label="Nombre del entregable"
              value={edicion.entregable ?? ''}
              placeholder="Ej.: Informe de evaluacion de efectividad"
              onChange={(e) => onCambio({ ...edicion, entregable: e.target.value })}
            />
          </div>

          <div>
            <div className="hg-fila" style={{ justifyContent: 'space-between' }}>
              <span className="hg-campo__label" style={{ margin: 0 }}>
                Rubrica de evaluacion ({rubrica.length} criterio{rubrica.length === 1 ? '' : 's'})
              </span>
              <Button variante="ghost" tamano="sm" onClick={() => setRubrica(rubricaDelCatalogo(tipo, listas))}>
                Restaurar del catalogo
              </Button>
            </div>
            <span className="hg-campo__ayuda">
              Un criterio obligatorio incumplido devuelve la entrega. Agregue los criterios propios de este entregable.
            </span>
            <div className="hg-pila" style={{ gap: 6, marginTop: 6 }}>
              {rubrica.map((it, i) => (
                <div key={it.id} className="hg-fila" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  <span className="hg-t-xs hg-t-ter" style={{ width: 18, textAlign: 'right' }}>
                    {i + 1}
                  </span>
                  <input
                    className="hg-input"
                    style={{ flex: 1, minWidth: 0 }}
                    value={it.texto}
                    placeholder="Describa el criterio"
                    aria-label={`Criterio ${i + 1}`}
                    onChange={(e) => cambiarItem(it.id, { texto: e.target.value })}
                  />
                  <label className="hg-check hg-t-xs" style={{ display: 'flex', gap: 4, whiteSpace: 'nowrap' }}>
                    <input
                      type="checkbox"
                      checked={it.obligatorio}
                      onChange={(e) => cambiarItem(it.id, { obligatorio: e.target.checked })}
                    />
                    Obligatorio
                  </label>
                  <Button
                    variante="ghost"
                    tamano="sm"
                    aria-label={`Quitar criterio ${i + 1}`}
                    onClick={() => setRubrica(rubrica.filter((x) => x.id !== it.id))}
                  >
                    ✕
                  </Button>
                </div>
              ))}
              {rubrica.length === 0 && (
                <span className="hg-t-xs hg-t-ter">Sin criterios. Agregue al menos uno.</span>
              )}
            </div>
            <div style={{ marginTop: 6 }}>
              <Button
                variante="ghost"
                tamano="sm"
                onClick={() => setRubrica([...rubrica, { id: nuevoId('rb'), texto: '', obligatorio: false }])}
              >
                + Agregar criterio especifico
              </Button>
            </div>
            {error && <span className="hg-campo__error">{error}</span>}
          </div>
        </div>
      )}
    </div>
  )
}
