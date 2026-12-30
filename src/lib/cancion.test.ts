import { expect, test } from 'bun:test';
import { inicioDeUnidad, marcaDeEditor, tira, unidadDe } from './cancion';

test('la unidad es un compás, o un segundo sin BPM', () => {
  expect([unidadDe(120), unidadDe(null)]).toEqual([2, 1]);
  expect(inicioDeUnidad(5.9, 120)).toBe(4);
  expect(inicioDeUnidad(5.9, null)).toBe(5);
});

test('la tira se corre según la entrada de la pista', () => {
  const canal = [Float32Array.from([1, 1, 1, 1])];
  expect(tira(canal, 4, 500, 0.5, 4)).toEqual([0, 1, 1, 0]);
  expect(tira(canal, 4, -500, 0.5, 4)).toEqual([1, 0, 0, 0]);
  expect(tira(canal, 4, 0, 0.5, 4)).toEqual([1, 1, 0, 0]);
});

test('el editor abre en el punto de la canción, sin pasar de su última casilla', () => {
  expect(marcaDeEditor(4, 120, 4)).toBe(0.5);
  expect(marcaDeEditor(100, 120, 1)).toBe(15 / 16);
});
