import { expect, test } from 'bun:test';
import { crearHistorial, deshacer, iguales, registrar, rehacer } from './historial';

const inicio = crearHistorial({ a: 0 });

test('deshacer y rehacer recorren los cambios; uno nuevo borra lo rehacible', () => {
  const dos = registrar(registrar(inicio, { a: 1 }), { a: 2 });
  expect(deshacer(dos).actual).toEqual({ a: 1 });
  expect(rehacer(deshacer(dos)).actual).toEqual({ a: 2 });
  expect(registrar(deshacer(dos), { a: 3 }).futuro).toEqual([]);
  expect(deshacer(inicio)).toBe(inicio);
  expect(rehacer(inicio)).toBe(inicio);
});

test('los cambios de un mismo gesto son un solo paso, y si vuelve atrás no queda ninguno', () => {
  const gesto = registrar(registrar(inicio, { a: 1 }), { a: 2 }, true);
  expect(deshacer(gesto).actual).toBe(inicio.actual);
  expect(registrar(gesto, { a: 0 }, true).pasado).toEqual([]);
});

test('guarda como mucho 100 pasos', () => {
  let h = inicio;
  for (let a = 1; a <= 150; a++) h = registrar(h, { a });
  expect(h.pasado).toHaveLength(100);
});

test('iguales compara campo a campo', () => {
  const lista: number[] = [];
  expect(iguales({ lista }, { lista })).toBe(true);
  expect(iguales({ lista }, { lista: [] })).toBe(false);
});
