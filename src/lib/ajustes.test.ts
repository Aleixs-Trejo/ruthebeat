import { expect, test } from 'bun:test';
import { AJUSTES_INICIALES, leerAjustes } from './ajustes';

test('lee ajustes válidos y corrige los fuera de rango', () => {
  const guardado = JSON.stringify({ dobles: false, teclados: [{ inicio: 10, visibles: 9 }, { inicio: 999, visibles: 2 }] });
  expect(leerAjustes(guardado)).toEqual({ dobles: false, teclados: [{ inicio: 10, visibles: 9 }, { inicio: 45, visibles: 7 }] });
});

test('cualquier basura vuelve a lo predeterminado', () => {
  for (const valor of [null, '', 'x', 'null', '[]', '{}', '{"teclados":5}', '{"teclados":[{"inicio":"a","visibles":null}]}']) {
    expect(leerAjustes(valor)).toEqual(AJUSTES_INICIALES);
  }
});
