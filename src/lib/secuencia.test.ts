import { expect, test } from 'bun:test';
import { alargar, alternar, casillasFuera, compasesEscritos, conSwing, copiarCompases, duracionDe, fijarCompases, limpiarCompases, notasDe, secuenciaVacia } from './secuencia';

const vacia = secuenciaVacia();
const una = alternar(vacia, { paso: 4, pieza: 'caja' });

test('una casilla se pone y se quita', () => {
  expect(una.casillas).toEqual([{ paso: 4, largo: 1, pieza: 'caja' }]);
  expect(alternar(una, { paso: 4, pieza: 'caja' }).casillas).toEqual([]);
  expect(alternar(vacia, { paso: 16, pieza: 'caja' })).toBe(vacia);
});

test('las casillas se convierten en notas con el BPM', () => {
  expect(notasDe(una, 'bateria', 120)).toEqual([{ inicio: 0.5, duracion: 0, pieza: 'caja', fuerza: 1 }]);
  expect(duracionDe(fijarCompases(una, 2), 120)).toBe(4);
});

test('una nota larga no invade la siguiente ni pasa del final', () => {
  const t = alternar(alternar(vacia, { paso: 0, midi: 60 }), { paso: 4, midi: 60 });
  expect(alargar(t, { paso: 0, midi: 60 }, 9).casillas[0]!.largo).toBe(4);
  expect(alargar(t, { paso: 4, midi: 60 }, 99).casillas[1]!.largo).toBe(12);
  expect(alternar(alargar(t, { paso: 0, midi: 60 }, 3), { paso: 2, midi: 60 }).casillas).toHaveLength(1);
  expect(notasDe(t, 'teclado', 90)[0]!.duracion).toBeCloseTo(60 / 90 / 4);
});

test('los compases van de 1 a 64 y acortar descarta lo que queda fuera', () => {
  const t = alargar(alternar(alternar(fijarCompases(vacia, 2), { paso: 14, midi: 60 }), { paso: 20, midi: 62 }), { paso: 14, midi: 60 }, 18);
  expect(casillasFuera(t, 1)).toBe(true);
  expect(casillasFuera(t, 2)).toBe(false);
  expect(fijarCompases(t, 1).casillas).toEqual([{ paso: 14, largo: 2, midi: 60 }]);
  expect([0, 999, 2.7, NaN].map(n => fijarCompases(vacia, n).compases)).toEqual([1, 64, 2, 1]);
});

test('los datos dañados se ignoran', () => {
  const rota = { compases: 1, casillas: [{ paso: 99, largo: 1, pieza: 'caja' }, { paso: 0, largo: 1, pieza: 'gong' }, null] } as never;
  expect(notasDe(rota, 'bateria', 120)).toEqual([]);
});

test('un tramo se copia a continuación, reemplazando lo que había', () => {
  const base = alargar(alternar(alternar(fijarCompases(vacia, 2), { paso: 14, midi: 60 }), { paso: 17, midi: 62 }), { paso: 14, midi: 60 }, 20);
  const { secuencia, pisa } = copiarCompases(base, 1, 1, 2);
  expect(pisa).toBe(true);
  expect(secuencia.compases).toBe(3);
  expect(secuencia.casillas).toEqual([
    { paso: 14, largo: 2, midi: 60 },
    { paso: 30, largo: 2, midi: 60 },
    { paso: 46, largo: 2, midi: 60 },
  ]);
  expect(copiarCompases(una, 1, 1, 1).pisa).toBe(false);
});

test('las copias no pasan de 64 compases', () => {
  expect(copiarCompases(fijarCompases(una, 4), 1, 4, 999).secuencia.compases).toBe(64);
  const llena = fijarCompases(una, 64);
  expect(copiarCompases(llena, 61, 64, 1).secuencia).toBe(llena);
});

test('el último compás escrito ignora los vacíos del final', () => {
  expect(compasesEscritos(fijarCompases(vacia, 16))).toBe(1);
  expect(compasesEscritos(alternar(fijarCompases(vacia, 16), { paso: 31, pieza: 'caja' }))).toBe(2);
  expect(compasesEscritos(alargar(alternar(fijarCompases(vacia, 4), { paso: 15, midi: 60 }), { paso: 15, midi: 60 }, 16))).toBe(2);
});

test('limpiar un tramo borra sus notas y recorta la que entraba en él', () => {
  const base = [12, 20, 40].reduce((s, paso) => alternar(s, { paso, midi: 60 }), fijarCompases(vacia, 3));
  const larga = alargar(base, { paso: 12, midi: 60 }, 17);
  expect(limpiarCompases(larga, 2, 2)).toEqual({ compases: 3, casillas: [{ paso: 12, largo: 4, midi: 60 }, { paso: 40, largo: 1, midi: 60 }] });
  expect(limpiarCompases(larga, 2, 99).casillas).toHaveLength(1);
  expect(limpiarCompases(una, 1, 1).casillas).toEqual([]);
});

test('el swing atrasa los contratiempos sin mover los tiempos', () => {
  expect([0, 1, 2, 3, 4].map(p => conSwing(p, 0))).toEqual([0, 1, 2, 3, 4]);
  expect(conSwing(4, 100)).toBe(4);
  expect(conSwing(2, 100)).toBeCloseTo((2 / 3) * 4);
  expect(conSwing(16, 100)).toBe(16);
});

test('la fuerza de cada golpe pasa a las notas; lo inválido suena normal', () => {
  const s = { compases: 1, casillas: [0.5, 1.4, 99].map((fuerza, paso) => ({ paso, largo: 1, pieza: 'caja' as const, fuerza })) };
  expect(notasDe(s, 'bateria', 120).map(n => n.fuerza)).toEqual([0.5, 1.4, 1]);
});
