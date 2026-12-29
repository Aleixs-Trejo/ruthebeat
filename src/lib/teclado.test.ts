import { expect, test } from 'bun:test';
import { interpretarTecla, limitarOctava } from './teclado';

test('las letras mapeadas devuelven su nota, sin importar mayúsculas', () => {
  expect(interpretarTecla('a')).toEqual({ nota: 'C' });
  expect(interpretarTecla('W')).toEqual({ nota: 'C#' });
  expect(interpretarTecla('j')).toEqual({ nota: 'B' });
});

test('los dígitos 0 a 8 cambian la octava', () => {
  expect(interpretarTecla('0')).toEqual({ octava: 0 });
  expect(interpretarTecla('8')).toEqual({ octava: 8 });
});

test('el resto se ignora', () => {
  for (const tecla of ['9', ' ', 'z', 'Enter', 'Tab', 'toString', '']) {
    expect(interpretarTecla(tecla)).toBeNull();
  }
});

test('la octava se mantiene entre 0 y 8', () => {
  expect(limitarOctava(-1)).toBe(0);
  expect(limitarOctava(9)).toBe(8);
  expect(limitarOctava(5)).toBe(5);
});
