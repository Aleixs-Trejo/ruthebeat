import { barrasDe, type Mapa } from './compas';

// Valores de la pista al empezar un compás (contado desde 0); entre dos puntos se pasa de a pocos.
export interface Punto {
  compas: number;
  volumen: number;
  paneo: number;
}

export const PUNTOS_MAXIMOS = 64;

export interface Paso {
  // Muestra de la mezcla.
  en: number;
  volumen: number;
  paneo: number;
}

// Uno por compás, en orden; si se repite, vale el último.
export const ordenarPuntos = (puntos: Punto[]) => [...new Map(puntos.map(p => [p.compas, p])).values()].sort((a, b) => a.compas - b.compas);

export const curvaDe = (puntos: Punto[], mapa: Mapa | undefined, bpm: number, frecuencia: number): Paso[] => {
  const barras = barrasDe(mapa, Math.max(...puntos.map(p => p.compas)) + 1);
  return ordenarPuntos(puntos).map(({ compas, volumen, paneo }) => ({ en: Math.round(((barras[compas]!.inicio * 5) / bpm) * frecuencia), volumen, paneo }));
};
