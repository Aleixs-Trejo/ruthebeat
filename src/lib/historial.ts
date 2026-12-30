const PASOS = 100;

export interface Historial<T> {
  pasado: T[];
  actual: T;
  futuro: T[];
}

export const crearHistorial = <T>(actual: T): Historial<T> => ({ pasado: [], actual, futuro: [] });

export const iguales = <T extends object>(a: T, b: T) => Object.keys({ ...a, ...b }).every(k => a[k as keyof T] === b[k as keyof T]);

// junto: sigue el mismo gesto, así que no cuenta como un paso más.
export const registrar = <T extends object>(h: Historial<T>, actual: T, junto = false): Historial<T> => {
  if (!junto) return { pasado: [...h.pasado, h.actual].slice(-PASOS), actual, futuro: [] };
  const anterior = h.pasado.at(-1);
  if (anterior && iguales(anterior, actual)) return { pasado: h.pasado.slice(0, -1), actual: anterior, futuro: [] };
  return { ...h, actual, futuro: [] };
};

export const deshacer = <T>(h: Historial<T>): Historial<T> =>
  h.pasado.length ? { pasado: h.pasado.slice(0, -1), actual: h.pasado.at(-1)!, futuro: [h.actual, ...h.futuro] } : h;

export const rehacer = <T>(h: Historial<T>): Historial<T> =>
  h.futuro.length ? { pasado: [...h.pasado, h.actual], actual: h.futuro[0]!, futuro: h.futuro.slice(1) } : h;
