import { expect, test } from 'bun:test';
import { notasDeAcorde } from './acordes';

test('arma el acorde desde la nota y descarta lo que se sale del piano', () => {
  expect(notasDeAcorde(60, '')).toEqual([60]);
  expect(notasDeAcorde(60, 'mayor')).toEqual([60, 64, 67]);
  expect(notasDeAcorde(106, 'septima')).toEqual([106]);
});
