import { esDelPiano } from './piano';

// Semitonos sobre la nota que se pone.
export const ACORDES = {
  mayor: { nombre: 'Acorde mayor', grados: [0, 4, 7] },
  menor: { nombre: 'Acorde menor', grados: [0, 3, 7] },
  septima: { nombre: 'Séptima', grados: [0, 4, 7, 10] },
  mayor7: { nombre: 'Mayor 7', grados: [0, 4, 7, 11] },
  menor7: { nombre: 'Menor 7', grados: [0, 3, 7, 10] },
  sus4: { nombre: 'Sus4', grados: [0, 5, 7] },
} as const;

export type IdAcorde = keyof typeof ACORDES;

// Las que se salen del piano no se ponen.
export const notasDeAcorde = (midi: number, acorde: IdAcorde | '') => (acorde ? ACORDES[acorde].grados.map(g => midi + g).filter(esDelPiano) : [midi]);
