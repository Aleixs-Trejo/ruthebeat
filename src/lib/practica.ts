import { PIEZAS, type IdPieza } from './bateria';
import { ajustar, type Nota } from './notas';
import { nombreNota } from './piano';
import type { Pista } from './proyecto';

export const CARRILES_MAXIMOS = 12;
// Segundos de distancia a la nota.
export const JUSTO = 0.07;
export const VALE = 0.18;

export interface Carril {
  nombre: string;
  midi?: number;
  pieza?: IdPieza;
}

export interface Objetivo {
  en: number;
  carril: number;
  estado?: 'justo' | 'temprano' | 'tarde' | 'fallado';
  // Dónde cae en la canción, aunque se practique un tramo o más lento.
  original?: number;
}

// null si la pista usa más notas distintas de las que caben.
export const partituraDe = ({ notas = [], ajuste, bpmAjuste, desfase }: Pick<Pista, 'notas' | 'ajuste' | 'bpmAjuste' | 'desfase'>) => {
  const puestas = ajustar(notas, bpmAjuste ?? null, ajuste ?? 0);
  const clave = (n: Nota) => (n.pieza ? PIEZAS.findIndex(p => p.id === n.pieza) : n.midi!);
  const claves = [...new Set(puestas.map(clave))].sort((a, b) => a - b);
  if (claves.length > CARRILES_MAXIMOS) return null;
  const carriles: Carril[] = claves.map(k => {
    const { midi, pieza } = puestas.find(n => clave(n) === k)!;
    return pieza ? { pieza, nombre: PIEZAS[k]!.nombre } : { midi, nombre: nombreNota(midi!) };
  });
  const ultimo: number[] = [];
  const objetivos: Objetivo[] = [];
  for (const n of [...puestas].sort((a, b) => a.inicio - b.inicio)) {
    const carril = claves.indexOf(clave(n));
    const en = n.inicio + desfase / 1000;
    // Los rebotes de un redoble no se pueden tocar uno por uno: vale el primero.
    const seguido = en - (ultimo[carril] ?? -1) < 0.09;
    ultimo[carril] = en;
    if (!seguido) objetivos.push({ en, carril });
  }
  return { carriles, objetivos };
};

// Marca el objetivo más cercano del carril; null si no había ninguno que tocar.
export const pulsar = (objetivos: Objetivo[], carril: number, t: number) => {
  let mejor: Objetivo | null = null;
  for (const o of objetivos) {
    if (o.carril === carril && !o.estado && Math.abs(o.en - t) <= VALE && (!mejor || Math.abs(o.en - t) < Math.abs(mejor.en - t))) mejor = o;
  }
  if (mejor) mejor.estado = Math.abs(mejor.en - t) <= JUSTO ? 'justo' : t < mejor.en ? 'temprano' : 'tarde';
  return mejor;
};

export const vencer = (objetivos: Objetivo[], t: number) => {
  for (const o of objetivos) if (!o.estado && t - o.en > VALE) o.estado = 'fallado';
};

// De 0 a 100. Las pulsaciones de más cuentan en contra: aporrear todo no puntúa.
export const puntaje = (objetivos: Objetivo[], deMas: number) => {
  const puntos = objetivos.reduce((suma, o) => suma + (o.estado === 'justo' ? 1 : o.estado === 'temprano' || o.estado === 'tarde' ? 0.5 : 0), 0);
  return objetivos.length ? Math.round((100 * puntos) / (objetivos.length + deMas)) : 0;
};

// Las notas de un tramo, contadas desde su inicio y a la velocidad elegida.
export const enTramo = (objetivos: Objetivo[], desde: number, hasta: number, velocidad: number): Objetivo[] =>
  objetivos.filter(o => o.en >= desde - 1e-6 && o.en < hasta - 1e-6).map(({ en, carril }) => ({ en: (en - desde) / velocidad, carril, original: en }));

// inicios: el segundo en que empieza cada compás.
export const peores = (objetivos: Objetivo[], inicios: number[]) => {
  const cuenta = new Map<number, number>();
  for (const o of objetivos) {
    if (o.estado !== 'fallado') continue;
    const compas = inicios.findLastIndex(i => i <= o.original! + 1e-6) + 1;
    if (compas) cuenta.set(compas, (cuenta.get(compas) ?? 0) + 1);
  }
  return [...cuenta].map(([compas, fallos]) => ({ compas, fallos })).sort((a, b) => b.fallos - a.fallos || a.compas - b.compas).slice(0, 3);
};
