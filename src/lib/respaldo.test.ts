import { expect, test } from 'bun:test';
import { esRespaldo, faltaRespaldo, juntar, separar } from './respaldo';

const bytes = async (partes: BlobPart[]) => new Uint8Array(await new Blob(partes).arrayBuffer());
const DIA = 86_400_000;

test('juntar y separar devuelve cada archivo intacto', async () => {
  const archivos = [new Uint8Array([1, 2, 3]), new Uint8Array([4])];
  const respaldo = await bytes(juntar(archivos));
  expect(esRespaldo(respaldo)).toBe(true);
  expect(separar(respaldo).map(a => [...a])).toEqual([[1, 2, 3], [4]]);
});

test('un respaldo cortado, vacío o ajeno no se acepta', async () => {
  const respaldo = await bytes(juntar([new Uint8Array([1, 2, 3])]));
  expect(() => separar(respaldo.slice(0, -1))).toThrow();
  expect(() => separar(respaldo.slice(0, 6))).toThrow();
  expect(() => separar(respaldo.slice(0, 4))).toThrow();
  expect(esRespaldo(new Uint8Array([82, 84, 72, 66]))).toBe(false);
});

test('avisa a los 7 días si hay cambios sin respaldar', () => {
  const ahora = 100 * DIA;
  const proyectos = [{ modificado: 50 * DIA }];
  expect(faltaRespaldo(proyectos, null, ahora - 8 * DIA, ahora)).toBe(true);
  expect(faltaRespaldo(proyectos, null, ahora - 6 * DIA, ahora)).toBe(false);
  expect(faltaRespaldo(proyectos, 60 * DIA, 0, ahora)).toBe(false);
  expect(faltaRespaldo(proyectos, 40 * DIA, 0, ahora)).toBe(true);
  expect(faltaRespaldo([], null, 0, ahora)).toBe(false);
});
