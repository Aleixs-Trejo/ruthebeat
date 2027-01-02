import { expect, test } from 'bun:test';
import { finDePedal, ponerTramo, recortarTramos } from './pedal';
import { actualizar, copiarCompases, fijarCompases, notasDe, reacomodar, type Secuencia } from './secuencia';
import { estirar } from './seleccion';

test('un tramo nuevo reemplaza lo que pisa y queda ordenado', () => {
  expect(ponerTramo([[0, 96]], 24, 48)).toEqual([[0, 24], [24, 48], [48, 96]]);
  expect(ponerTramo([[48, 96]], 0, 24)).toEqual([[0, 24], [48, 96]]);
  expect(ponerTramo([[0, 24], [24, 48]], 0, 48)).toEqual([[0, 48]]);
});

test('recortar quita lo que queda fuera', () => {
  expect(recortarTramos([[0, 60], [72, 96]], 48)).toEqual([[0, 48]]);
});

test('solo sostiene las notas que empiezan con el pedal pisado', () => {
  expect(finDePedal([[12, 48]], 12)).toBe(48);
  expect(finDePedal([[12, 48]], 0)).toBe(0);
  expect(finDePedal([[12, 48]], 48)).toBe(0);
});

const con = (pedal?: [number, number][]): Secuencia => ({ compases: 2, partes: 12, ...(pedal && { pedal }), casillas: [{ paso: 0, largo: 3, midi: 60 }, { paso: 48, largo: 3, midi: 62 }] });

test('el pedal de antes se convierte en un tramo por compás', () => {
  expect(actualizar({ ...con(), pedal: true } as unknown as Secuencia).pedal).toEqual([[0, 48], [48, 96]]);
});

test('con pedal por tramos la nota dura hasta que se suelta', () => {
  const [primera, segunda] = notasDe(con([[0, 24]]), 'teclado', 120);
  expect(primera!.duracion).toBeCloseTo(1);
  expect(segunda!.duracion).toBeCloseTo(0.125);
});

test('los tramos siguen a los compases', () => {
  expect(fijarCompases(con([[0, 24], [48, 96]]), 1).pedal).toEqual([[0, 24]]);
  expect(fijarCompases(con([[48, 96]]), 1).pedal).toBeUndefined();
  expect(copiarCompases(con([[0, 24]]), 1, 1, 1).secuencia.pedal).toEqual([[0, 24], [48, 72]]);
  expect(reacomodar(con([[48, 72]]), { general: '3/4' }).secuencia.pedal).toEqual([[36, 60]]);
});

test('alargar y acortar la selección respeta el mínimo y la nota siguiente', () => {
  const s: Secuencia = { compases: 1, partes: 12, casillas: [{ paso: 0, largo: 3, midi: 60 }, { paso: 6, largo: 3, midi: 60 }] };
  const larga = estirar(s, [s.casillas[0]!], 1);
  expect(larga.notas).toEqual([{ paso: 0, largo: 6, midi: 60 }]);
  expect(estirar(larga.secuencia, larga.notas, 1).notas[0]!.largo).toBe(6);
  expect(estirar(s, [s.casillas[0]!], -1).notas[0]!.largo).toBe(3);
});
