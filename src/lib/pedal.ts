// Partes en las que el pedal está pisado: [desde, hasta), ordenadas y sin pisarse.
export type Tramo = [number, number];

// El tramo nuevo manda: a los que pisa les queda solo lo que sobresale.
export const ponerTramo = (tramos: Tramo[], desde: number, hasta: number): Tramo[] =>
  [...tramos.flatMap(([a, b]): Tramo[] => [[a, Math.min(b, desde)], [Math.max(a, hasta), b]]), [desde, hasta] as Tramo]
    .filter(([a, b]) => b > a)
    .sort(([a], [b]) => a - b);

export const recortarTramos = (tramos: Tramo[], fin: number): Tramo[] => tramos.filter(([a]) => a < fin).map(([a, b]) => [a, Math.min(b, fin)]);

// Hasta dónde sostiene una nota que empieza en `paso`; 0 si el pedal está suelto.
export const finDePedal = (tramos: Tramo[] | undefined, paso: number) => tramos?.find(([a, b]) => a <= paso && paso < b)?.[1] ?? 0;
