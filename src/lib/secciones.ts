// Tramo con nombre (intro, verso, coro), en compases contados desde 0 e incluidos los dos extremos.
export interface Parte {
  desde: number;
  hasta: number;
  nombre: string;
}

export const PARTES_MAXIMAS = 64;
export const LARGO_NOMBRE = 20;

export const quitarParte = (partes: Parte[], desde: number) => partes.filter(p => p.desde !== desde);

// Las que se cruzan con la nueva se reemplazan: dos nombres sobre un compás no se leerían.
export const ponerParte = (partes: Parte[], { desde, hasta, nombre }: Parte) => {
  const limpio = nombre.trim().slice(0, LARGO_NOMBRE);
  if (!limpio) return partes;
  return [...partes.filter(p => p.hasta < desde || p.desde > hasta), { desde, hasta, nombre: limpio }].sort((a, b) => a.desde - b.desde).slice(0, PARTES_MAXIMAS);
};
