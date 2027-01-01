import type { IdPieza } from './bateria';
import type { IdCompas } from './compas';
import { barras, type Casilla, type Secuencia } from './secuencia';

interface Golpe {
  pieza: IdPieza;
  // Partes desde el inicio del compás (12 por negra).
  pasos: number[];
  fuerza?: number;
}

export interface Patron {
  id: string;
  nombre: string;
  compas: IdCompas;
  golpes: Golpe[];
}

// Corcheas con las del contratiempo más suaves.
const corcheas = (pieza: IdPieza): Golpe[] => [
  { pieza, pasos: [0, 12, 24, 36] },
  { pieza, pasos: [6, 18, 30, 42], fuerza: 0.5 },
];

export const PATRONES: Patron[] = [
  { id: 'rock', nombre: 'Rock', compas: '4/4', golpes: [...corcheas('hihat'), { pieza: 'bombo', pasos: [0, 24] }, { pieza: 'caja', pasos: [12, 36] }] },
  { id: 'pop', nombre: 'Pop', compas: '4/4', golpes: [...corcheas('hihat'), { pieza: 'bombo', pasos: [0, 18, 24] }, { pieza: 'caja', pasos: [12, 36] }] },
  { id: 'balada', nombre: 'Balada', compas: '4/4', golpes: [...corcheas('ride'), { pieza: 'bombo', pasos: [0, 24, 30] }, { pieza: 'aro', pasos: [12, 36] }] },
  {
    id: 'seis-octavos',
    nombre: '6/8',
    compas: '6/8',
    golpes: [{ pieza: 'hihat', pasos: [0, 18] }, { pieza: 'hihat', pasos: [6, 12, 24, 30], fuerza: 0.5 }, { pieza: 'bombo', pasos: [0] }, { pieza: 'caja', pasos: [18] }],
  },
];

export const patronesPara = (s: Secuencia) => {
  const medidas = new Set<IdCompas>(barras(s).map(b => b.compas));
  return PATRONES.filter(p => medidas.has(p.compas));
};

// Reemplaza las notas de los compases con la medida del patrón; los demás quedan igual.
export const ponerPatron = (s: Secuencia, { compas, golpes }: Patron) => {
  const todas = barras(s);
  const destino = todas.filter(b => b.compas === compas);
  const dentro = (paso: number) => destino.some(b => paso >= b.inicio && paso < b.inicio + b.largo);
  const nuevas: Casilla[] = destino.flatMap(b =>
    golpes.flatMap(({ pieza, pasos, fuerza }) => pasos.map(paso => ({ pieza, paso: b.inicio + paso, largo: 3, ...(fuerza && { fuerza }) }))),
  );
  // Los patrones van en semicorcheas: en esos compases se quitan tresillos y seisillos.
  let tiempo = 0;
  const divisiones = { ...s.divisiones };
  for (const barra of todas) {
    for (const _ of barra.tiempos) {
      if (barra.compas === compas) delete divisiones[tiempo];
      tiempo++;
    }
  }
  return {
    secuencia: { ...s, casillas: [...s.casillas.filter(c => !dentro(c.paso)), ...nuevas], divisiones: Object.keys(divisiones).length ? divisiones : undefined },
    reemplaza: s.casillas.some(c => dentro(c.paso)),
  };
};
