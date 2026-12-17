/**
 * Piezas para formularios guiados: secciones numeradas, opciones en botones y
 * una lista con busqueda para elegir entre muchas filas (personas,
 * actividades). Sustituyen al <select> cuando lo que hay que elegir necesita
 * contexto para elegir bien: ver el cargo de una persona o el avance de una
 * actividad antes de seleccionarla.
 */

import { useMemo, useState, type ReactNode } from 'react'

export function Seccion({
  paso,
  titulo,
  nota,
  children,
}: {
  paso?: number
  titulo: string
  nota?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="hg-form__seccion">
      <div className="hg-form__titulo">
        {paso != null && <span className="hg-form__paso">{paso}</span>}
        {titulo}
      </div>
      {nota && <div className="hg-form__nota">{nota}</div>}
      {children}
    </section>
  )
}

export interface Opcion<T extends string> {
  valor: T
  etiqueta: string
  descripcion?: string
  color?: string
}

/** Grupo de opciones excluyentes en forma de botones (radio visual). */
export function Opciones<T extends string>({
  opciones,
  valor,
  onCambio,
  tarjetas,
  etiquetaAria,
}: {
  opciones: Opcion<T>[]
  valor: T | '' | undefined
  onCambio: (v: T) => void
  /** Botones grandes con descripcion, en cuadricula. */
  tarjetas?: boolean
  etiquetaAria?: string
}) {
  return (
    <div className={`hg-opciones${tarjetas ? ' hg-opciones--tarjetas' : ''}`} role="radiogroup" aria-label={etiquetaAria}>
      {opciones.map((o) => {
        const on = o.valor === valor
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={on}
            className={`hg-opcion${on ? ' hg-opcion--on' : ''}`}
            onClick={() => onCambio(o.valor)}
          >
            <span>
              {o.color && <span className="hg-opcion__marca" style={{ background: o.color }} />}
              {o.etiqueta}
            </span>
            {tarjetas && o.descripcion && <span className="hg-opcion__desc">{o.descripcion}</span>}
          </button>
        )
      })}
    </div>
  )
}

export interface ItemLista {
  id: string
  grupo?: string
  /** Texto contra el que se busca. */
  texto: string
  contenido: ReactNode
  deshabilitado?: boolean
}

/** Lista con busqueda y agrupacion; un clic elige. */
export function ListaSeleccion({
  items,
  seleccionado,
  onElegir,
  placeholder = 'Buscar…',
  vacio = 'Sin resultados.',
}: {
  items: ItemLista[]
  seleccionado?: string | null
  onElegir: (id: string) => void
  placeholder?: string
  vacio?: string
}) {
  const [q, setQ] = useState('')
  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? items.filter((i) => i.texto.toLowerCase().includes(t)) : items
  }, [items, q])

  const grupos: { grupo: string; items: ItemLista[] }[] = []
  for (const it of filtrados) {
    const g = it.grupo ?? ''
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.grupo === g) ultimo.items.push(it)
    else grupos.push({ grupo: g, items: [it] })
  }

  return (
    <div className="hg-lista-sel">
      <input
        className="hg-lista-sel__buscar"
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label={placeholder}
      />
      <div className="hg-lista-sel__items" role="listbox">
        {filtrados.length === 0 && <div className="hg-lista-sel__vacio">{vacio}</div>}
        {grupos.map((g) => (
          <div key={g.grupo || '_'}>
            {g.grupo && <div className="hg-lista-sel__grupo">{g.grupo}</div>}
            {g.items.map((it) => (
              <button
                key={it.id}
                type="button"
                role="option"
                aria-selected={it.id === seleccionado}
                disabled={it.deshabilitado}
                className={`hg-lista-sel__item${it.id === seleccionado ? ' hg-lista-sel__item--on' : ''}`}
                onClick={() => onElegir(it.id)}
              >
                {it.contenido}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
