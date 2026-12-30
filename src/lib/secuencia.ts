import { PIEZAS, type IdPieza } from './bateria';
import type { Nota } from './notas';
import { esDelPiano } from './piano';

export const CASILLAS_POR_COMPAS = 16;
export const FUERZAS = [
  { valor: 0.5, nombre: 'Suave' },
  { valor: 1, nombre: 'Normal' },
  { valor: 1.4, nombre: 'Acento' },
];
// A 40 BPM, 64 compases son algo más de 6 minutos: siempre caben en una pista.
export const COMPASES_MAXIMOS = 64;

export interface Casilla {
  paso: number;
  largo: number;
  pieza?: IdPieza;
  midi?: number;
  // Solo golpes de batería.
  fuerza?: number;
}

export interface Secuencia {
  compases: number;
  casillas: Casilla[];
}

type Lugar = Omit<Casilla, 'largo'>;

export const secuenciaVacia = (): Secuencia => ({ compases: 1, casillas: [] });

export const duracionDeCasilla = (bpm: number) => 60 / bpm / 4;

const casillasDe = (s: Secuencia) => s.compases * CASILLAS_POR_COMPAS;

export const duracionDe = (s: Secuencia, bpm: number) => casillasDe(s) * duracionDeCasilla(bpm);

const mismaFila = (a: Lugar, b: Lugar) => a.pieza === b.pieza && a.midi === b.midi;

export const casillaEn = (s: Secuencia, c: Lugar) => s.casillas.find(x => mismaFila(x, c) && x.paso <= c.paso && c.paso < x.paso + x.largo);

export const alternar = <T extends Secuencia>(s: T, c: Lugar): T => {
  const ocupada = casillaEn(s, c);
  if (ocupada) return { ...s, casillas: s.casillas.filter(x => x !== ocupada) };
  if (c.paso < 0 || c.paso >= casillasDe(s)) return s;
  return { ...s, casillas: [...s.casillas, { ...c, largo: 1 }] };
};

export const alargar = <T extends Secuencia>(s: T, c: Lugar, hasta: number): T => {
  const tope = Math.min(casillasDe(s), ...s.casillas.filter(x => mismaFila(x, c) && x.paso > c.paso).map(x => x.paso));
  const largo = Math.max(1, Math.min(tope, hasta + 1) - c.paso);
  return { ...s, casillas: s.casillas.map(x => (mismaFila(x, c) && x.paso === c.paso ? { ...x, largo } : x)) };
};

const limitarCompases = (compases: number) => Math.min(COMPASES_MAXIMOS, Math.max(1, Math.floor(compases) || 1));

// Hay algo que se perdería al acortar.
export const casillasFuera = (s: Secuencia, compases: number) => s.casillas.some(c => c.paso >= limitarCompases(compases) * CASILLAS_POR_COMPAS);

export const fijarCompases = (s: Secuencia, compases: number): Secuencia => {
  const nuevos = limitarCompases(compases);
  const fin = nuevos * CASILLAS_POR_COMPAS;
  return { compases: nuevos, casillas: s.casillas.filter(c => c.paso < fin).map(c => ({ ...c, largo: Math.min(c.largo, fin - c.paso) })) };
};

// Reparte cada tiempo de 4 casillas: la primera mitad se estira hasta, como mucho, dos tercios (tresillo).
export const conSwing = (casilla: number, swing: number) => {
  const mitad = 0.5 + swing / 600;
  const tiempo = Math.floor(casilla / 4);
  const resto = casilla / 4 - tiempo;
  return (tiempo + (resto < 0.5 ? resto * 2 * mitad : mitad + (resto - 0.5) * 2 * (1 - mitad))) * 4;
};

export const notasDe = (s: Secuencia, origen: 'teclado' | 'bateria', bpm: number, swing = 0) => {
  const paso = duracionDeCasilla(bpm);
  // Lo guardado puede estar dañado o venir de otra versión.
  const sirve = (c: Casilla | null): c is Casilla =>
    !!c &&
    Number.isInteger(c.paso) && c.paso >= 0 && c.paso < casillasDe(s) &&
    (origen === 'bateria' ? PIEZAS.some(x => x.id === c.pieza) : Number.isInteger(c.midi) && esDelPiano(c.midi!));
  return s.casillas
    .filter(sirve)
    .sort((a, b) => a.paso - b.paso)
    .map((c): Nota =>
    {
      const inicio = conSwing(c.paso, swing);
      if (origen === 'bateria') return { inicio: inicio * paso, duracion: 0, pieza: c.pieza, fuerza: FUERZAS.some(f => f.valor === c.fuerza) ? c.fuerza : 1 };
      const fin = conSwing(c.paso + Math.max(1, Math.min(c.largo, casillasDe(s) - c.paso)), swing);
      return { inicio: inicio * paso, duracion: (fin - inicio) * paso, midi: c.midi };
    });
};

// Escribe copias del tramo justo después de él, alargando la pista si hace falta. `pisa`: había notas ahí.
export const copiarCompases = (s: Secuencia, desde: number, hasta: number, veces: number) => {
  const primero = Math.min(s.compases, Math.max(1, Math.floor(desde) || 1));
  const ultimo = Math.min(s.compases, Math.max(primero, Math.floor(hasta) || primero));
  const tramo = ultimo - primero + 1;
  const copias = Math.min(Math.max(1, Math.floor(veces) || 1), Math.floor((COMPASES_MAXIMOS - ultimo) / tramo));
  if (copias < 1) return { secuencia: s, pisa: false };
  const inicio = (primero - 1) * CASILLAS_POR_COMPAS;
  const corte = ultimo * CASILLAS_POR_COMPAS;
  const fin = corte + copias * tramo * CASILLAS_POR_COMPAS;
  const recortar = (c: Casilla, tope: number) => ({ ...c, largo: Math.min(c.largo, tope - c.paso) });
  const origen = s.casillas.filter(c => c.paso >= inicio && c.paso < corte).map(c => recortar(c, corte));
  const casillas = [
    ...s.casillas.filter(c => c.paso < corte).map(c => recortar(c, corte)),
    ...Array.from({ length: copias }, (_, i) => origen.map(c => ({ ...c, paso: c.paso + (i + 1) * (corte - inicio) }))).flat(),
    ...s.casillas.filter(c => c.paso >= fin),
  ];
  return {
    secuencia: { compases: Math.max(s.compases, fin / CASILLAS_POR_COMPAS), casillas },
    pisa: s.casillas.some(c => c.paso >= corte && c.paso < fin),
  };
};

// Hasta qué compás llegan las notas; 1 si no hay ninguna.
export const compasesEscritos = (s: Secuencia) => Math.max(1, ...s.casillas.map(c => Math.ceil((c.paso + c.largo) / CASILLAS_POR_COMPAS)));

// Borra las notas del tramo sin cambiar el largo de la pista.
export const limpiarCompases = (s: Secuencia, desde: number, hasta: number): Secuencia => {
  const inicio = (desde - 1) * CASILLAS_POR_COMPAS;
  const fin = hasta * CASILLAS_POR_COMPAS;
  return {
    compases: s.compases,
    casillas: s.casillas.filter(c => c.paso < inicio || c.paso >= fin).map(c => (c.paso < inicio ? { ...c, largo: Math.min(c.largo, inicio - c.paso) } : c)),
  };
};
