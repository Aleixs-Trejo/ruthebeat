const COLORES = ['#ff3d81', '#22d3ff', '#ffb627', '#4dff9a', '#b45cff', '#ff6b35', '#3d7bff', '#e6ff3d', '#ff5ce1', '#00ffd0', '#ff4545', '#9db4ff'];

// El bombo cruza toda la pista y no usa el color de su carril.
export const BOMBO = '#ff8a1f';

export const colorDe = (carril: number) => COLORES[carril % COLORES.length]!;

const mezclar = (color: string, hacia: number, cuanto: number) =>
  `#${[1, 3, 5].map(i => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - cuanto) + hacia * cuanto).toString(16).padStart(2, '0')).join('')}`;

// Luz y sombra de un mismo color, para dar volumen.
export const claro = (color: string) => mezclar(color, 255, 0.65);
export const hondo = (color: string) => mezclar(color, 12, 0.55);
