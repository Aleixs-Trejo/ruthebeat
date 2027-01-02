// Pista en perspectiva: z va de 0 (línea de toque) a 1 (fondo).
const HONDO = 3;

export interface Escena {
  centro: number;
  // Altura de la línea de toque y media anchura de la pista ahí.
  toque: number;
  mitad: number;
  horizonte: number;
}

// techo: dónde termina la pista por arriba.
export const escenaDe = (centro: number, toque: number, mitad: number, techo: number): Escena => {
  const fondo = escala(1);
  return { centro, toque, mitad, horizonte: (techo - fondo * toque) / (1 - fondo) };
};

// Las que ya pasaron siguen bajando, sin crecer sin control.
export const escala = (z: number) => 1 / (1 + Math.max(-0.2, z) * HONDO);

// u va de -1 (borde izquierdo) a 1 (borde derecho).
export const punto = ({ centro, toque, mitad, horizonte }: Escena, u: number, z: number) => {
  const s = escala(z);
  return { x: centro + u * mitad * s, y: horizonte + (toque - horizonte) * s, s };
};

export const bordesDeCarril = (carril: number, carriles: number): [number, number] => [(carril / carriles) * 2 - 1, ((carril + 1) / carriles) * 2 - 1];
