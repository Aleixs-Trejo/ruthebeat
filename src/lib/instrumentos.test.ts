import { expect, test } from 'bun:test';
import { INSTRUMENTO_INICIAL, INSTRUMENTOS, leerInstrumento } from './instrumentos';

test('lee un instrumento guardado', () => {
  for (const { id } of INSTRUMENTOS) expect(leerInstrumento(id)).toBe(id);
});

test('uno desconocido o ausente vuelve al predeterminado', () => {
  for (const valor of [null, '', 'banjo', 'toString']) expect(leerInstrumento(valor)).toBe(INSTRUMENTO_INICIAL);
});
