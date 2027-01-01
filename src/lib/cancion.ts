import { barrasDe, type Mapa } from './compas';
import { celdasDe, partesDe, type Secuencia } from './secuencia';

// Los compases de la canción en segundos, hasta cubrir `hasta`; sin BPM, segundos sueltos.
export const unidades = (mapa: Mapa | undefined, bpm: number | null, hasta: number) => {
  if (!bpm) return Array.from({ length: Math.max(1, Math.ceil(hasta - 1e-6)) }, (_, i) => ({ inicio: i, fin: i + 1, compas: undefined }));
  const parte = 5 / bpm;
  // El compás más corto es el de 2/4: con esto siempre alcanza.
  const barras = barrasDe(mapa, Math.ceil(hasta / (24 * parte)) + 1).map(b => ({ inicio: b.inicio * parte, fin: (b.inicio + b.largo) * parte, compas: b.compas }));
  return barras.slice(0, Math.max(1, barras.findIndex(b => b.fin >= hasta - 1e-6) + 1));
};

// En segundos desde el inicio de la secuencia; el primero de cada compás lleva acento.
export const clicsDe = ({ compas, compases }: Secuencia, bpm: number) =>
  barrasDe(compas, compases).flatMap(b => b.tiempos.map((t, i) => ({ en: (t.inicio * 5) / bpm, acento: i === 0 })));

// Los clics de un bucle de `vuelta` segundos entre dos momentos.
export const clicsEnBucle = (clics: { en: number; acento: boolean }[], vuelta: number, desde: number, hasta: number) => {
  const dentro: typeof clics = [];
  for (let n = Math.max(0, Math.floor(desde / vuelta)); n * vuelta <= hasta; n++) {
    for (const { en, acento } of clics) {
      const t = n * vuelta + en;
      if (t >= desde && t <= hasta) dentro.push({ en: t, acento });
    }
  }
  return dentro;
};

// Picos de `total` tramos de `paso` segundos desde el inicio de la canción.
export const tira = (canales: Float32Array[], frecuencia: number, desfaseMs: number, paso: number, total: number) => {
  const desfase = (desfaseMs / 1000) * frecuencia;
  return Array.from({ length: total }, (_, i) => {
    const desde = Math.max(0, Math.round(i * paso * frecuencia - desfase));
    const hasta = Math.round((i + 1) * paso * frecuencia - desfase);
    let maximo = 0;
    for (const canal of canales) {
      for (let n = desde; n < Math.min(hasta, canal.length); n++) maximo = Math.max(maximo, Math.abs(canal[n]!));
    }
    return Math.min(1, maximo);
  });
};

// De 0 a 1 dentro de una pista escrita: el inicio de la casilla de ese momento.
export const marcaDeEditor = (segundos: number, bpm: number, secuencia: Secuencia) => {
  const paso = (segundos * bpm) / 5 + 1e-6;
  const celda = celdasDe(secuencia).findLast(c => c.paso <= paso);
  return (celda?.paso ?? 0) / partesDe(secuencia);
};

// Dos vueltas seguidas: la primera limpia y la segunda, que es la que se repite, con las colas encima.
export const conCola = (canal: Float32Array, largo: number) => {
  const doble = new Float32Array(largo * 2);
  doble.set(canal.subarray(0, largo));
  doble.set(canal.subarray(0, largo), largo);
  for (let i = largo; i < canal.length; i++) doble[largo + (i % largo)]! += canal[i]!;
  return doble;
};

interface Seccion {
  inicio: number;
  fin: number;
}

export const tramoDe = (barras: Seccion[], a: number, b: number) => ({ inicio: barras[Math.min(a, b)]!.inicio, fin: barras[Math.max(a, b)]!.fin });

export const enSeccion = (segundo: number, { inicio, fin }: Seccion) => (segundo < fin ? segundo : inicio + ((segundo - inicio) % (fin - inicio)));

export const desdeEn = (segundo: number, { inicio, fin }: Seccion) => (segundo >= inicio - 1e-6 && segundo < fin - 0.05 ? segundo : inicio);
