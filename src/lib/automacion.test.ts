import { expect, test } from 'bun:test';
import { curvaDe, ordenarPuntos } from './automacion';
import { mezclarPistas } from './proyecto';

const punto = (compas: number, volumen: number, paneo = 0) => ({ compas, volumen, paneo });

test('un punto por compás, en orden', () => {
  expect(ordenarPuntos([punto(2, 50), punto(0, 10), punto(2, 80)])).toEqual([punto(0, 10), punto(2, 80)]);
});

test('cada punto cae al inicio de su compás, aunque el compás cambie', () => {
  // A 120 BPM un 4/4 dura 2 s y un 2/4 dura 1 s.
  expect(curvaDe([punto(2, 50)], undefined, 120, 100)[0]!.en).toBe(400);
  expect(curvaDe([punto(2, 50)], { general: '4/4', cambios: { 1: '2/4' } }, 120, 100)[0]!.en).toBe(300);
});

test('la mezcla sube de a pocos entre puntos y se mantiene fuera de ellos', () => {
  const canales = [new Float32Array(8).fill(0.5)];
  const curva = [{ en: 2, volumen: 0, paneo: 0 }, { en: 6, volumen: 100, paneo: 0 }];
  const [izquierda] = mezclarPistas([{ canales, volumen: 100, desfase: 0, curva }], 1000)!;
  expect([...izquierda!]).toEqual([0, 0, 0, 0.125, 0.25, 0.375, 0.5, 0.5]);
});

test('el paneo automatizado baja el otro lado', () => {
  const canales = [new Float32Array(2).fill(0.5)];
  const [izquierda, derecha] = mezclarPistas([{ canales, volumen: 100, desfase: 0, curva: [{ en: 0, volumen: 100, paneo: 100 }] }], 1000)!;
  expect([izquierda![0], derecha![0]]).toEqual([0, 0.5]);
});
