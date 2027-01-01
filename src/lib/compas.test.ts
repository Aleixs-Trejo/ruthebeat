import { expect, test } from 'bun:test';
import { barrasDe, COMPASES, cuentaDe, limpiarMapa } from './compas';
import { alargar, alternar, celdasDe, conSwing, copiarCompases, dividir, duracionDe, fijarCompases, notasDe, reacomodar, secuenciaVacia } from './secuencia';

const vacia = secuenciaVacia();
const poner = (s = vacia, ...pasos: number[]) => pasos.reduce((x, paso) => alternar(x, { paso, pieza: 'caja' }), s);
const pasos = (s: { casillas: { paso: number }[] }) => s.casillas.map(c => c.paso);

test('cada compás mide lo suyo y los siguientes se corren', () => {
  expect(COMPASES.map(c => c.tiempos.reduce((a: number, b) => a + b, 0))).toEqual([24, 36, 48, 60, 36, 42, 72]);
  expect(barrasDe({ general: '4/4', cambios: { 0: '2/4' } }, 3).map(b => [b.inicio, b.largo])).toEqual([[0, 24], [24, 48], [72, 48]]);
});

test('un mapa que dice lo mismo que 4/4 no se guarda', () => {
  expect(limpiarMapa({ general: '4/4', cambios: { 1: '4/4' } })).toBeUndefined();
  expect(limpiarMapa({ general: '3/4', cambios: { 1: '3/4', 2: '4/4' } })).toEqual({ general: '3/4', cambios: { 2: '4/4' } });
});

test('en 6/8 cada tiempo tiene seis semicorcheas, sin tresillos ni swing', () => {
  const s = reacomodar(vacia, { general: '6/8' }).secuencia;
  expect(celdasDe(s).map(c => c.largo)).toEqual(Array(12).fill(3));
  expect(dividir(s, 0, 1, 3).secuencia).toBe(s);
  expect(notasDe(poner(s, 6), 'bateria', 120, 100)[0]!.inicio).toBe(0.25);
  expect(duracionDe(s, 120)).toBe(1.5);
  expect(conSwing(2, 100)).toBeGreaterThan(2);
});

test('acortar un compás pierde lo que sobra; los siguientes se corren con sus notas', () => {
  const s = poner(fijarCompases(vacia, 2), 36, 48);
  const corto = reacomodar(s, { general: '4/4', cambios: { 0: '2/4' } });
  expect(corto.pierde).toBe(true);
  expect(pasos(corto.secuencia)).toEqual([24]);
  const largo = reacomodar(dividir(s, 4, 4, 3).secuencia, { general: '4/4', cambios: { 0: '5/4' } });
  expect(largo.pierde).toBe(false);
  expect(pasos(largo.secuencia)).toEqual([36, 60]);
  expect(largo.secuencia.divisiones).toEqual({ 5: 3 });
  expect(reacomodar(largo.secuencia, undefined).secuencia).toEqual(dividir(s, 4, 4, 3).secuencia);
});

test('una nota larga que no cabe se recorta al final del compás', () => {
  const s = alargar(alternar(vacia, { paso: 12, midi: 60 }), { paso: 12, midi: 60 }, 45);
  expect(reacomodar(s, { general: '2/4' }).secuencia.casillas).toEqual([{ paso: 12, largo: 12, midi: 60 }]);
});

test('copiar a un compás más corto recorta y lo avisa', () => {
  const base = reacomodar(fijarCompases(vacia, 2), { general: '4/4', cambios: { 1: '2/4' } }).secuencia;
  const copia = copiarCompases(poner(base, 0, 36), 1, 1, 1);
  expect(copia.recorta).toBe(true);
  expect(pasos(copia.secuencia)).toEqual([0, 36, 48]);
});

test('acortar o mover una nota cuenta como pérdida', () => {
  const redonda = alargar(alternar(vacia, { paso: 0, midi: 60 }), { paso: 0, midi: 60 }, 45);
  expect(reacomodar(redonda, { general: '3/4' }).pierde).toBe(true);
  expect(reacomodar(poner(dividir(vacia, 0, 0, 3).secuencia, 4), { general: '6/8' }).pierde).toBe(true);
  expect(reacomodar(poner(vacia, 0, 6), { general: '3/4' }).pierde).toBe(false);
});

test('una nota ligada no invade el compás siguiente al acortado', () => {
  const s = alargar(alternar(fijarCompases(vacia, 3), { paso: 36, midi: 60 }), { paso: 36, midi: 60 }, 81);
  const corto = reacomodar(s, { general: '4/4', cambios: { 1: '2/4' } });
  expect(corto.secuencia.casillas).toEqual([{ paso: 36, largo: 36, midi: 60 }]);
  expect(corto.pierde).toBe(true);
});

test('copiar una redonda a un compás corto avisa', () => {
  const base = reacomodar(fijarCompases(vacia, 2), { general: '4/4', cambios: { 1: '2/4' } }).secuencia;
  const redonda = alargar(alternar(base, { paso: 0, midi: 60 }), { paso: 0, midi: 60 }, 45);
  expect(copiarCompases(redonda, 1, 1, 1).recorta).toBe(true);
});

test('la cuenta de entrada es un compás como el primero', () => {
  expect(cuentaDe(undefined, 120)).toEqual({ entradas: [0, 0.5, 1, 1.5], duracion: 2 });
  expect(cuentaDe({ general: '4/4', cambios: { 0: '7/8' } }, 120)).toEqual({ entradas: [0, 0.5, 1], duracion: 1.75 });
  expect(cuentaDe({ general: '6/8' }, 120)).toEqual({ entradas: [0, 0.75], duracion: 1.5 });
});

test('sin BPM la cuenta son 3 segundos', () => {
  expect(cuentaDe({ general: '6/8' }, null)).toEqual({ entradas: [0, 1, 2], duracion: 3 });
});
