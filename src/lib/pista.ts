import { barrasDe, type Mapa } from './compas';

export const PISTA_MAXIMA = 480;
export const SINCRONIA_MAXIMA = 400;

export interface Tramo {
  inicio: number;
  fin: number;
}

export interface Rejilla {
  // Segundo de la canción en el que arranca la reproducción.
  posicion: number;
  primero: number;
  tiempo: number;
  tramo?: Tramo;
  // Sin él, 4/4.
  compas?: Mapa;
}

export const limitarBpm = (bpm: number) => (bpm > 0 ? Math.round(Math.min(240, Math.max(40, bpm)) * 100) / 100 : null);

// Primer tiempo de la rejilla detectada que no queda antes de que empiece a sonar.
export const primerTiempo = (desfase: number, tiempo: number, sonido: number) =>
  desfase + Math.max(0, Math.ceil((sonido - 0.05 - desfase) / tiempo)) * tiempo;

export const bpmDeToques = (toques: number[]) => {
  let desde = toques.length - 1;
  while (desde > 0 && toques.length - desde < 8 && toques[desde]! - toques[desde - 1]! < 2000) desde--;
  const tiempos = toques.length - 1 - desde;
  return tiempos > 0 ? limitarBpm(Math.round((60000 * tiempos) / (toques.at(-1)! - toques[desde]!))) : null;
};

export const primerSonido = (canales: Float32Array[], frecuencia: number) => {
  for (let i = 0; i < canales[0]!.length; i++) {
    if (canales.some(c => Math.abs(c[i]!) > 0.02)) return i / frecuencia;
  }
  return 0;
};

// Clics entre dos instantes medidos desde que arrancó la reproducción.
export const clicsEntre = (desde: number, hasta: number, { posicion, primero, tiempo, tramo, compas }: Rejilla) => {
  // El compás más corto tiene dos negras: con esto alcanza hasta donde se pide.
  const delMapa =
    compas &&
    barrasDe(compas, Math.ceil((posicion + hasta + (tramo?.fin ?? 0)) / (2 * tiempo)) + 1).flatMap(b => b.tiempos.map((t, i) => ({ en: primero + (t.inicio / 12) * tiempo, acento: i === 0 })));
  const clics: { en: number; acento: boolean }[] = [];
  const repite = tramo && posicion < tramo.fin;
  let comienzo = 0;
  let inicio = posicion;
  while (comienzo <= hasta) {
    const largo = repite ? tramo.fin - inicio : Infinity;
    for (const { en: segundo, acento } of delMapa ?? []) {
      const dentro = segundo - inicio;
      const en = comienzo + dentro;
      if (dentro >= largo - 1e-6 || en > hasta + 1e-6) break;
      if (dentro >= -1e-6 && en >= desde - 1e-6) clics.push({ en: Math.max(0, en), acento });
    }
    for (let n = Math.ceil((inicio - primero) / tiempo - 1e-6); !delMapa; n++) {
      const dentro = primero + n * tiempo - inicio;
      const en = comienzo + dentro;
      if (dentro >= largo - 1e-6 || en > hasta + 1e-6) break;
      if (en >= desde - 1e-6) clics.push({ en: Math.max(0, en), acento: ((n % 4) + 4) % 4 === 0 });
    }
    if (!repite) break;
    comienzo += largo;
    inicio = tramo.inicio;
  }
  return clics;
};

// El adelanto compensa el retraso con el que se toca respecto de lo que se oye.
export const mezclar = (voz: Float32Array[], pista: Float32Array[], adelanto: number) => {
  const mezcla = voz.map((canal, c) => pista[c]!.map((muestra, i) => muestra + (canal[i + adelanto] ?? 0)));
  let maximo = 1;
  for (const canal of mezcla) for (const muestra of canal) maximo = Math.max(maximo, Math.abs(muestra));
  if (maximo > 1) for (const canal of mezcla) canal.forEach((m, i) => (canal[i] = m / maximo));
  return mezcla;
};

export const posicionEnPista = (transcurrido: number, desde: number, { inicio, fin }: Tramo, repite: boolean) => {
  const seguida = desde + Math.max(0, transcurrido);
  if (seguida < fin) return seguida;
  return repite ? inicio + ((seguida - fin) % (fin - inicio)) : fin;
};
