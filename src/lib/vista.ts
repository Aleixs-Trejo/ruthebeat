// saltos: pasa de página; continuo: la tira corre con la línea; libre: no se mueve sola.
export type Vista = 'saltos' | 'continuo' | 'libre';

// La columna fija de los nombres tapa el borde izquierdo.
const NOMBRES = 80;

// scrollLeft que deja la línea (en x) a esa fracción (0 a 1) de la parte visible.
export const camaraEn = (x: number, ancho: number, fraccion: number) => x - NOMBRES - (ancho - NOMBRES) * fraccion;
