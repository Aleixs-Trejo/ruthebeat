import { expect, test } from 'bun:test';
import { escribirBorrador, leerBorrador } from './borrador';
import type { Pista } from './proyecto';
import { secuenciaVacia } from './secuencia';

const inicial: Pista = { id: 'a', nombre: 'a', origen: 'teclado', volumen: 80, silenciada: false, sola: false, desfase: 0, secuencia: secuenciaVacia() };
const editada: Pista = { ...inicial, nombre: 'b', secuencia: { ...secuenciaVacia(), casillas: [{ paso: 0, largo: 3, midi: 60 }] } };

test('recupera lo escrito sobre la misma versión', () => {
  expect(leerBorrador(escribirBorrador(inicial, editada), inicial)).toEqual(editada);
  // El volumen cambiado en Mezcla no invalida el borrador ni se pisa.
  expect(leerBorrador(escribirBorrador(inicial, editada), { ...inicial, volumen: 10 })!.volumen).toBe(10);
});

test('se descarta si la pista cambió o está dañado', () => {
  expect(leerBorrador(escribirBorrador(inicial, editada), editada)).toBeNull();
  for (const malo of [null, '{mal', 'null', '{"base":1}']) expect(leerBorrador(malo, inicial)).toBeNull();
});
