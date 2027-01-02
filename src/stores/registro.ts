import type { IdPieza } from '../lib/bateria';
import { crearRegistro, type Nota } from '../lib/notas';
import { ahora } from '../audio/pista';

// Lo que se toca durante una grabación, contado desde el primer tiempo.
let registro: ReturnType<typeof crearRegistro> | undefined;
let cero = 0;

export const empezarRegistro = (primerTiempo: number) => {
  registro = crearRegistro();
  cero = primerTiempo;
};

export const anotarAtaque = (midi: number, fuerza: number) => registro?.atacar(midi, ahora() - cero, fuerza);
export const anotarSuelta = (midi: number) => registro?.soltar(midi, ahora() - cero);
export const anotarGolpe = (pieza: IdPieza, fuerza: number) => registro?.golpe(pieza, fuerza, ahora() - cero);

export const terminarRegistro = (): Nota[] => {
  const notas = registro?.cerrar(ahora() - cero) ?? [];
  registro = undefined;
  return notas;
};
