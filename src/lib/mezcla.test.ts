import { expect, test } from 'bun:test';
import { audible, sumarGolpe } from './mezcla';

test('quita el silencio final de un golpe', () => {
  const golpe = [new Float32Array([1, 0.5, 0, 0]), new Float32Array([0, 0, 0.5, 0])];
  expect(audible(golpe).map(c => c.length)).toEqual([3, 3]);
  expect(audible([new Float32Array(4)]).map(c => c.length)).toEqual([0]);
});

test('suma el golpe en su sitio sin salirse del final', () => {
  const salida = [new Float32Array([1, 1, 1, 1])];
  sumarGolpe(salida, [new Float32Array([1, 2, 3])], 2, 100);
  expect([...salida[0]!]).toEqual([1, 1, 2, 3]);
});

test('un golpe cortado se apaga desde el corte', () => {
  const salida = [new Float32Array(200)];
  sumarGolpe(salida, [new Float32Array(200).fill(1)], 10, 20, 20);
  expect(salida[0]![19]).toBe(1);
  expect(salida[0]![40]!).toBeCloseTo(Math.exp(-1), 5);
  // Pasadas siete constantes de tiempo ya no suena.
  expect(salida[0]![199]).toBe(0);
});

test('otro tono lee el golpe más rápido, interpolando', () => {
  const salida = [new Float32Array(4)];
  sumarGolpe(salida, [new Float32Array([0, 1, 2, 3])], 0, 100, Infinity, 1, 1.5);
  expect([...salida[0]!]).toEqual([0, 1.5, 3, 0]);
});
