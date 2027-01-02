import { expect, test } from 'bun:test';
import { tramoVisible } from './tramoVisible';

// 40 compases de 100 px.
const inicios = Array.from({ length: 41 }, (_, i) => i * 100);

test('los compases a la vista, con margen y en bloques de 4', () => {
  expect(tramoVisible(inicios, 0, 350)).toEqual([0, 8]);
  expect(tramoVisible(inicios, 1250, 350)).toEqual([8, 24]);
});

test('no se sale de la pista', () => {
  expect(tramoVisible(inicios, 3900, 350)).toEqual([32, 40]);
  expect(tramoVisible(inicios, 99999, 350)).toEqual([32, 40]);
  expect(tramoVisible([0, 100], -50, 350)).toEqual([0, 1]);
});
