import { expect, test } from 'bun:test';
import { lugarEnEscala } from './escalas';

test('marca la tónica, las notas de la escala y las de fuera', () => {
  // La menor: La (69) es la tónica, Do (72) está dentro y Do sostenido no.
  expect([69, 72, 73].map(m => lugarEnEscala(m, 9, 'menor'))).toEqual(['tonica', 'dentro', 'fuera']);
  expect([60, 62, 64, 65, 67, 69, 71].every(m => lugarEnEscala(m, 0, 'mayor') !== 'fuera')).toBe(true);
});
