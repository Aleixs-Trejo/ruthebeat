// Largos en partes (12 por negra). Un tiempo de 18 es una negra con puntillo.
export const COMPASES = [
  { id: '2/4', tiempos: [12, 12] },
  { id: '3/4', tiempos: [12, 12, 12] },
  { id: '4/4', tiempos: [12, 12, 12, 12] },
  { id: '5/4', tiempos: [12, 12, 12, 12, 12] },
  { id: '6/8', tiempos: [18, 18] },
  { id: '7/8', tiempos: [12, 12, 18] },
  { id: '12/8', tiempos: [18, 18, 18, 18] },
] as const;

export type IdCompas = (typeof COMPASES)[number]['id'];

export interface Mapa {
  general: IdCompas;
  // Por número de compás, desde 0.
  cambios?: Record<number, IdCompas>;
}

export const compasEn = (mapa: Mapa | undefined, i: number): IdCompas => mapa?.cambios?.[i] ?? mapa?.general ?? '4/4';

export const barrasDe = (mapa: Mapa | undefined, cuantas: number) => {
  let paso = 0;
  return Array.from({ length: cuantas }, (_, i) => {
    const compas = compasEn(mapa, i);
    const inicio = paso;
    const tiempos = COMPASES.find(c => c.id === compas)!.tiempos.map(largo => {
      const tiempo = { inicio: paso, largo: largo as 12 | 18 };
      paso += largo;
      return tiempo;
    });
    return { inicio, largo: paso - inicio, compas, tiempos };
  });
};

// Sin los cambios que repiten el general; undefined si todo es 4/4.
export const limpiarMapa = ({ general, cambios }: Mapa): Mapa | undefined => {
  const utiles = Object.entries(cambios ?? {}).filter(([, c]) => c !== general);
  if (!utiles.length) return general === '4/4' ? undefined : { general };
  return { general, cambios: Object.fromEntries(utiles) };
};

// La cuenta de entrada al grabar, en segundos; sin BPM, tres segundos sueltos.
export const cuentaDe = (mapa: Mapa | undefined, bpm: number | null) => {
  if (!bpm) return { entradas: [0, 1, 2], duracion: 3 };
  const { largo, tiempos } = barrasDe(mapa, 1)[0]!;
  return { entradas: tiempos.map(t => (t.inicio * 5) / bpm), duracion: (largo * 5) / bpm };
};
