import { expect, test } from 'bun:test';
import { leerVolumen, limitarVolumen, VOLUMEN_INICIAL } from './volumen';

test('limita entre 0 y 100 en enteros', () => {
  expect(limitarVolumen(-5)).toBe(0);
  expect(limitarVolumen(140)).toBe(100);
  expect(limitarVolumen(42.6)).toBe(43);
});

test('lee un volumen guardado válido, incluido el cero', () => {
  expect(leerVolumen('0')).toBe(0);
  expect(leerVolumen('55')).toBe(55);
});

test('un valor ausente o inválido vuelve al predeterminado', () => {
  for (const valor of [null, '', ' ', 'abc', 'Infinity', '-1', '101']) {
    expect(leerVolumen(valor)).toBe(VOLUMEN_INICIAL);
  }
});
