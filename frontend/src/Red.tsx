import { useMemo } from "react";
import type { Fuente, Grafo } from "./api";

type Props = { grafo: Grafo | null; fuentes: Fuente[] };

/** La red de notas de la bóveda. Se iluminan las que ha usado la última respuesta:
 *  rellenas las encontradas directamente, con borde las que llegaron siguiendo un enlace. */
export function Red({ grafo, fuentes }: Props) {
  const ancho = 440;
  const alto = 300;

  const posiciones = useMemo(() => {
    const mapa = new Map<string, { x: number; y: number }>();
    if (!grafo) return mapa;
    const n = grafo.nodos.length;
    const cx = ancho / 2;
    const cy = alto / 2;
    const radio = Math.min(cx - 120, cy - 22);
    grafo.nodos.forEach((nodo, i) => {
      const angulo = (2 * Math.PI * i) / n - Math.PI / 2;
      mapa.set(nodo.id, { x: cx + radio * Math.cos(angulo), y: cy + radio * Math.sin(angulo) });
    });
    return mapa;
  }, [grafo]);

  if (!grafo) return null;

  const directas = new Set(fuentes.filter((f) => !f.via).map((f) => f.nota));
  const porEnlace = new Set(fuentes.filter((f) => f.via).map((f) => f.nota));
  const caminos = new Set(fuentes.filter((f) => f.via).map((f) => [f.via, f.nota].sort().join("|")));

  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="red" role="img" aria-label="Red de notas de la bóveda">
      {grafo.aristas.map(({ a, b }) => {
        const pa = posiciones.get(a)!;
        const pb = posiciones.get(b)!;
        const activa = caminos.has([a, b].sort().join("|"));
        return (
          <line key={`${a}|${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                className={activa ? "arista activa" : "arista"} />
        );
      })}
      {grafo.nodos.map((nodo) => {
        const p = posiciones.get(nodo.id)!;
        const clase = directas.has(nodo.id) ? "nodo directo" : porEnlace.has(nodo.id) ? "nodo enlace" : "nodo";
        const r = 4 + Math.min(nodo.enlaces, 6);
        const derecha = p.x >= ancho / 2;
        return (
          <g key={nodo.id} className={clase}>
            <circle cx={p.x} cy={p.y} r={r} />
            <text x={p.x + (derecha ? r + 4 : -r - 4)} y={p.y + 3.5} textAnchor={derecha ? "start" : "end"}>
              {nodo.id.length > 24 ? nodo.id.slice(0, 23) + "…" : nodo.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
