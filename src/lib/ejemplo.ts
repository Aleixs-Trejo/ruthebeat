// El proyecto que se ofrece en un Estudio vacío: cuatro compases para oír cómo se juntan las pistas.
import type { Pista, Proyecto } from './proyecto';
import { notasDe, type Casilla } from './secuencia';

const BPM = 100;
const COMPAS = 48;

const pista = (nombre: string, origen: 'teclado' | 'bateria', sonido: Pick<Pista, 'instrumento' | 'kit'>, casillas: Casilla[]): Pista => {
  const secuencia = { compases: 4, casillas, partes: 12 as const };
  return { id: crypto.randomUUID(), nombre, origen, volumen: 80, silenciada: false, sola: false, desfase: 0, ...sonido, secuencia, notas: notasDe(secuencia, origen, BPM) };
};

// Por compás: [parte, midi, largo].
const melodia = (compases: [number, number, number][][]) => compases.flatMap((notas, i) => notas.map(([paso, midi, largo]) => ({ paso: i * COMPAS + paso, midi, largo })));

const ritmo = [0, 1, 2, 3].flatMap(i => {
  const en = (paso: number, pieza: Casilla['pieza']) => ({ paso: i * COMPAS + paso, pieza, largo: 3 });
  return [en(0, 'bombo'), en(24, 'bombo'), en(12, 'caja'), en(36, 'caja'), ...[0, 6, 12, 18, 24, 30, 36, 42].map(p => en(p, 'hihat'))];
});

export const proyectoDeEjemplo = (): Proyecto => ({
  id: crypto.randomUUID(),
  nombre: 'Ejemplo',
  bpm: BPM,
  modificado: Date.now(),
  pistas: [
    pista('batería', 'bateria', { kit: 'rock' }, ritmo),
    // Do, la menor, fa y sol.
    pista('bajo', 'teclado', { instrumento: 'bajo' }, melodia([36, 33, 41, 43].map(midi => [[0, midi, 18], [24, midi, 18]]))),
    pista(
      'teclado',
      'teclado',
      { instrumento: 'piano-electrico' },
      melodia([
        [[0, 64, 12], [12, 67, 12], [24, 69, 12], [36, 67, 12]],
        [[0, 64, 18], [18, 60, 6], [24, 62, 24]],
        [[0, 65, 12], [12, 69, 12], [24, 72, 12], [36, 69, 12]],
        [[0, 67, 18], [18, 62, 6], [24, 64, 12], [36, 62, 12]],
      ]),
    ),
  ],
});
