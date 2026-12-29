import { expect, test } from 'bun:test';
import { BLANCAS, indiceDeDo, limitarInicio, limitarVisibles, nombreNota, TECLAS_PIANO } from './piano';

test('el piano va de A0 a C8 con 88 teclas, 52 blancas', () => {
  expect(TECLAS_PIANO).toHaveLength(88);
  expect(BLANCAS).toBe(52);
  expect(nombreNota(TECLAS_PIANO[0]!.midi)).toBe('A0');
  expect(nombreNota(TECLAS_PIANO.at(-1)!.midi)).toBe('C8');
  expect(nombreNota(61)).toBe('C#4');
});

test('sabe dónde empieza cada Do', () => {
  expect(indiceDeDo(1)).toBe(2);
  expect(indiceDeDo(4)).toBe(23);
  expect(indiceDeDo(8)).toBe(51);
  expect(indiceDeDo(0)).toBe(0);
});

test('la ventana no se sale del piano ni del zoom permitido', () => {
  expect(limitarInicio(-3, 14)).toBe(0);
  expect(limitarInicio(100, 14)).toBe(38);
  expect(limitarVisibles(1)).toBe(7);
  expect(limitarVisibles(99)).toBe(21);
});
