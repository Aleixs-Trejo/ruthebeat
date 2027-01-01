import { expect, test } from 'bun:test';
import { camaraEn } from './vista';

test('deja la línea en la fracción pedida de la parte visible', () => {
  // 400 px visibles, 80 de ellos tapados por los nombres: quedan 320.
  expect(camaraEn(1000, 400, 0)).toBe(920);
  expect(camaraEn(1000, 400, 0.5)).toBe(760);
  expect(camaraEn(1000, 400, 1)).toBe(600);
});
