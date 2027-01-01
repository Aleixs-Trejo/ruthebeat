import { expect, test } from 'bun:test';
import { ponerParte, quitarParte } from './secciones';

const intro = { desde: 0, hasta: 3, nombre: 'Intro' };
const coro = { desde: 8, hasta: 11, nombre: 'Coro' };

test('las partes quedan en orden y una nueva reemplaza a las que pisa', () => {
  expect(ponerParte([coro], intro)).toEqual([intro, coro]);
  expect(ponerParte([intro, coro], { desde: 3, hasta: 8, nombre: 'Verso' })).toEqual([{ desde: 3, hasta: 8, nombre: 'Verso' }]);
});

test('sin nombre no se agrega y el largo se recorta', () => {
  expect(ponerParte([intro], { desde: 4, hasta: 5, nombre: '   ' })).toEqual([intro]);
  expect(ponerParte([], { desde: 0, hasta: 0, nombre: ` ${'a'.repeat(30)} ` })[0]!.nombre).toHaveLength(20);
});

test('quitar por el compás donde empieza', () => {
  expect(quitarParte([intro, coro], 8)).toEqual([intro]);
});
