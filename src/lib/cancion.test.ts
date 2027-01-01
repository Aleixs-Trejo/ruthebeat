import { expect, test } from 'bun:test';
import { clicsDe, clicsEnBucle, marcaDeEditor, tira, unidades, conCola, desdeEn, enSeccion, tramoDe } from './cancion';

test('la canción se mide en compases de su largo, o en segundos sin BPM', () => {
  expect(unidades({ general: '3/4' }, 120, 3).map(u => [u.inicio, u.fin])).toEqual([[0, 1.5], [1.5, 3]]);
  expect(unidades(undefined, 120, 4.5).map(u => u.inicio)).toEqual([0, 2, 4]);
  expect(unidades(undefined, null, 1.5)).toHaveLength(2);
});

test('el metrónomo da un clic por tiempo y sigue en la vuelta siguiente', () => {
  const clics = clicsDe({ compases: 1, casillas: [], partes: 12, compas: { general: '7/8' } }, 120);
  expect(clics).toEqual([{ en: 0, acento: true }, { en: 0.5, acento: false }, { en: 1, acento: false }]);
  expect(clicsEnBucle(clics, 1.75, 1, 2.25).map(c => c.en)).toEqual([1, 1.75, 2.25]);
});

test('la tira se corre según la entrada de la pista', () => {
  const canal = [Float32Array.from([1, 1, 1, 1])];
  expect(tira(canal, 4, 500, 0.5, 4)).toEqual([0, 1, 1, 0]);
  expect(tira(canal, 4, -500, 0.5, 4)).toEqual([1, 0, 0, 0]);
  expect(tira(canal, 4, 0, 0.5, 4)).toEqual([1, 1, 0, 0]);
});

test('el editor abre en la casilla de ese momento, sin pasar de la última', () => {
  const s = { compases: 4, casillas: [], partes: 12 as const };
  expect(marcaDeEditor(4, 120, s)).toBe(0.5);
  expect(marcaDeEditor(100, 120, { ...s, compases: 1 })).toBe(15 / 16);
  expect(marcaDeEditor(1, 120, { ...s, compases: 2, compas: { general: '2/4' } })).toBe(0.5);
});

test('en el bucle, lo que sigue sonando al final continúa en la vuelta siguiente, no en la primera', () => {
  expect([...conCola(new Float32Array([1, 0, 0, 0.5]), 3)]).toEqual([1, 0, 0, 1.5, 0, 0]);
  // Una cola más larga que la vuelta da más de una.
  expect([...conCola(new Float32Array([0, 0, 0.5, 0.25, 0.125]), 2)]).toEqual([0, 0, 0.625, 0.25]);
});

test('la sección va de un compás a otro en cualquier orden', () => {
  const barras = [{ inicio: 0, fin: 2 }, { inicio: 2, fin: 4 }, { inicio: 4, fin: 6 }];
  expect(tramoDe(barras, 2, 1)).toEqual({ inicio: 2, fin: 6 });
  expect(tramoDe(barras, 0, 0)).toEqual({ inicio: 0, fin: 2 });
});

test('dentro de la sección la posición da vueltas', () => {
  const s = { inicio: 2, fin: 6 };
  expect(enSeccion(3, s)).toBe(3);
  expect(enSeccion(6, s)).toBe(2);
  expect(enSeccion(11, s)).toBe(3);
});

test('fuera de la sección se empieza por su inicio', () => {
  const s = { inicio: 2, fin: 6 };
  expect(desdeEn(3, s)).toBe(3);
  expect(desdeEn(0, s)).toBe(2);
  expect(desdeEn(6, s)).toBe(2);
});
