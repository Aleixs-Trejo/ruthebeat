import type { Objetivo } from './practica';

// Adorno de la partida: el récord sigue siendo el porcentaje.
export interface Marcador {
  combo: number;
  mejor: number;
  puntos: number;
}

export type Golpe = NonNullable<Objetivo['estado']> | 'demas';

export const VACIO: Marcador = { combo: 0, mejor: 0, puntos: 0 };

export const multiplicador = (combo: number) => Math.min(4, 1 + Math.floor(combo / 8));

const BASE: Record<Golpe, number> = { justo: 100, temprano: 50, tarde: 50, fallado: 0, demas: 0 };

export const marcar = ({ combo, mejor, puntos }: Marcador, golpe: Golpe): Marcador => {
  const sigue = BASE[golpe] ? combo + 1 : 0;
  return { combo: sigue, mejor: Math.max(mejor, sigue), puntos: puntos + BASE[golpe] * multiplicador(sigue) };
};
