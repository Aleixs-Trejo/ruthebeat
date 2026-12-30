import { expect, test } from 'bun:test';
import { bpmDeToques, clicsEntre, limitarBpm, mezclar, posicionEnPista, primerSonido, primerTiempo } from './pista';

test('acota el BPM y admite dejarlo vacío', () => {
  expect([limitarBpm(10), limitarBpm(500), limitarBpm(93.456)]).toEqual([40, 240, 93.46]);
  for (const vacio of [NaN, 0, -5]) expect(limitarBpm(vacio)).toBeNull();
});

test('calcula el BPM con los toques recientes', () => {
  expect(bpmDeToques([0, 500, 1000, 1500])).toBe(120);
  expect(bpmDeToques([1000])).toBeNull();
  // Una pausa larga empieza una cuenta nueva.
  expect(bpmDeToques([0, 500, 9000, 9600, 10200])).toBe(100);
});

test('encuentra el primer sonido saltando el silencio', () => {
  const canal = new Float32Array(1000);
  canal[300] = 0.005;
  canal[500] = -0.4;
  expect(primerSonido([canal], 1000)).toBe(0.5);
  expect(primerSonido([new Float32Array(10)], 1000)).toBe(0);
});

test('ubica los clics desde el primer tiempo, con acento cada cuatro', () => {
  const rejilla = { posicion: 1, primero: 1, tiempo: 0.5 };
  expect(clicsEntre(0, 2.5, rejilla)).toEqual([
    { en: 0, acento: true },
    { en: 0.5, acento: false },
    { en: 1, acento: false },
    { en: 1.5, acento: false },
    { en: 2, acento: true },
    { en: 2.5, acento: false },
  ]);
  expect(clicsEntre(0.2, 0.6, rejilla)).toEqual([{ en: 0.5, acento: false }]);
});

test('al repetir un tramo los clics siguen la canción', () => {
  // Tramo de 1 a 2.2 s: la vuelta no es múltiplo del tiempo y el clic se realinea.
  const clics = clicsEntre(0, 2.4, { posicion: 1, primero: 1, tiempo: 0.5, tramo: { inicio: 1, fin: 2.2 } });
  expect(clics.map(c => Math.round(c.en * 100) / 100)).toEqual([0, 0.5, 1, 1.2, 1.7, 2.2]);
});

test('mezcla adelantando lo tocado y sin saturar', () => {
  const voz = [new Float32Array([0, 0, 0.5, 0.8])];
  const pista = [new Float32Array([0.1, 0.1, 0.1, 0.1])];
  expect([...mezclar(voz, pista, 2)[0]!].map(v => +v.toFixed(2))).toEqual([0.6, 0.9, 0.1, 0.1]);
  const fuerte = mezclar([new Float32Array([1, 0.5])], [new Float32Array([1, 0])], 0)[0]!;
  expect([...fuerte]).toEqual([1, 0.25]);
});

test('calcula por dónde va la canción, con y sin repetición', () => {
  const tramo = { inicio: 2, fin: 6 };
  expect(posicionEnPista(-0.1, 3, tramo, false)).toBe(3);
  expect(posicionEnPista(1, 3, tramo, false)).toBe(4);
  expect(posicionEnPista(10, 3, tramo, false)).toBe(6);
  expect(posicionEnPista(4, 3, tramo, true)).toBe(3);
  expect(posicionEnPista(12, 3, tramo, true)).toBe(3);
});

test('lleva el primer tiempo detectado a donde empieza la música', () => {
  expect(primerTiempo(0.2, 0.5, 1.6)).toBeCloseTo(1.7);
  expect(primerTiempo(0.2, 0.5, 0)).toBeCloseTo(0.2);
  // Un golpe apenas antes del primer sonido detectado sigue contando.
  expect(primerTiempo(0.5, 0.5, 0.52)).toBeCloseTo(0.5);
});

test('con compases el clic acentúa cada uno y sigue sus tiempos', () => {
  const clics = clicsEntre(0, 2.6, { posicion: 0, primero: 0, tiempo: 0.5, compas: { general: '6/8' } });
  expect(clics.map(c => [c.en, c.acento])).toEqual([[0, true], [0.75, false], [1.5, true], [2.25, false]]);
});
