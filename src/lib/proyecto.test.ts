import { expect, test } from 'bun:test';
import { alinear, audibles, mezclarPistas, nuevoProyecto, recortarEnSitio, type Pista } from './proyecto';

const pista = (cambio: Partial<Pista>): Pista => ({ id: 'a', nombre: 'a', origen: 'teclado', volumen: 100, silenciada: false, sola: false, desfase: 0, ...cambio });
const onda = (...m: number[]) => Float32Array.from(m);

test('un proyecto sin nombre recibe uno', () => {
  expect(nuevoProyecto('  ', 5)).toMatchObject({ nombre: 'Mi canción', bpm: null, modificado: 5, pistas: [] });
});

test('silencio y solo deciden qué suena', () => {
  const [a, b, c] = [pista({ id: 'a' }), pista({ id: 'b', sola: true }), pista({ id: 'c', sola: true, silenciada: true })];
  expect(audibles([a, pista({ id: 'm', silenciada: true })])).toEqual([a]);
  expect(audibles([a, b, c])).toEqual([b]);
});

test('la mezcla suma con volumen y llega hasta la más larga', () => {
  const mezcla = mezclarPistas(
    [
      { canales: [onda(0.25, 0.25)], volumen: 100, desfase: 0 },
      { canales: [onda(0.5), onda(0.25)], volumen: 50, desfase: 0 },
    ],
    1000,
  )!;
  expect(mezcla.map(c => [...c])).toEqual([[0.5, 0.25], [0.375, 0.25]]);
  expect(mezclarPistas([], 1000)).toBeNull();
});

test('el desfase atrasa o recorta el inicio', () => {
  const una = (desfase: number) => [...mezclarPistas([{ canales: [onda(0.5, 0.25)], volumen: 100, desfase }], 1000)![0]!];
  expect(una(1)).toEqual([0, 0.5, 0.25]);
  expect(una(-1)).toEqual([0.25]);
  expect(una(-1000)).toEqual([0]);
});

test('solo normaliza si se pasa de 1', () => {
  const fuerte = { canales: [onda(1, 0.5)], volumen: 100, desfase: 0 };
  expect([...mezclarPistas([fuerte, fuerte], 1000)![0]!]).toEqual([1, 0.5]);
});

test('alinear quita el retraso del inicio', () => {
  expect(alinear([onda(1, 2, 3)], 2).map(c => [...c])).toEqual([[3]]);
});

test('recortar en sitio calla lo de fuera sin mover lo de dentro', () => {
  expect(recortarEnSitio([onda(1, 2, 3, 4)], 1, 3).map(c => [...c])).toEqual([[0, 2, 3]]);
});
