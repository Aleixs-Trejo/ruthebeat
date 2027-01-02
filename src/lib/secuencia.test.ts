import { expect, test } from 'bun:test';
import { alargar, alternar, casillasFuera, compasesEscritos, conSwing, copiarCompases, duracionDe, fijarCompases, limpiarCompases, notasDe, actualizar, celdasDe, dividir, secuenciaVacia } from './secuencia';

const vacia = secuenciaVacia();
const una = alternar(vacia, { paso: 12, pieza: 'caja' });

test('una casilla se pone y se quita', () => {
  expect(una.casillas).toEqual([{ paso: 12, largo: 3, pieza: 'caja' }]);
  expect(alternar(una, { paso: 12, pieza: 'caja' }).casillas).toEqual([]);
  expect(alternar(vacia, { paso: 48, pieza: 'caja' })).toBe(vacia);
});

test('las casillas se convierten en notas con el BPM', () => {
  expect(notasDe(una, 'bateria', 120)).toEqual([{ inicio: 0.5, duracion: 0, pieza: 'caja', fuerza: 1 }]);
  expect(duracionDe(fijarCompases(una, 2), 120)).toBe(4);
});

test('una nota larga no invade la siguiente ni pasa del final', () => {
  const t = alternar(alternar(vacia, { paso: 0, midi: 60 }), { paso: 12, midi: 60 });
  expect(alargar(t, { paso: 0, midi: 60 }, 27).casillas[0]!.largo).toBe(12);
  expect(alargar(t, { paso: 12, midi: 60 }, 99).casillas[1]!.largo).toBe(36);
  expect(alternar(alargar(t, { paso: 0, midi: 60 }, 9), { paso: 6, midi: 60 }).casillas).toHaveLength(1);
  expect(notasDe(t, 'teclado', 90)[0]!.duracion).toBeCloseTo(60 / 90 / 4);
});

test('los compases van de 1 a 256 y acortar descarta lo que queda fuera', () => {
  const t = alargar(alternar(alternar(fijarCompases(vacia, 2), { paso: 42, midi: 60 }), { paso: 60, midi: 62 }), { paso: 42, midi: 60 }, 54);
  expect(casillasFuera(t, 1)).toBe(true);
  expect(casillasFuera(t, 2)).toBe(false);
  expect(fijarCompases(t, 1).casillas).toEqual([{ paso: 42, largo: 6, midi: 60 }]);
  expect([0, 999, 2.7, NaN].map(n => fijarCompases(vacia, n).compases)).toEqual([1, 256, 2, 1]);
});

test('los datos dañados se ignoran', () => {
  const rota = { ...vacia, casillas: [{ paso: 297, largo: 3, pieza: 'caja' }, { paso: 0, largo: 3, pieza: 'gong' }, null] } as never;
  expect(notasDe(rota, 'bateria', 120)).toEqual([]);
});

test('un tramo se copia a continuación, reemplazando lo que había', () => {
  const base = alargar(alternar(alternar(fijarCompases(vacia, 2), { paso: 42, midi: 60 }), { paso: 51, midi: 62 }), { paso: 42, midi: 60 }, 60);
  const { secuencia, pisa } = copiarCompases(base, 1, 1, 2);
  expect(pisa).toBe(true);
  expect(secuencia.compases).toBe(3);
  expect(secuencia.casillas).toEqual([
    { paso: 42, largo: 6, midi: 60 },
    { paso: 90, largo: 6, midi: 60 },
    { paso: 138, largo: 6, midi: 60 },
  ]);
  expect(copiarCompases(una, 1, 1, 1).pisa).toBe(false);
});

test('las copias no pasan de 256 compases', () => {
  expect(copiarCompases(fijarCompases(una, 4), 1, 4, 999).secuencia.compases).toBe(256);
  const llena = fijarCompases(una, 256);
  expect(copiarCompases(llena, 253, 256, 1).secuencia).toBe(llena);
});

test('el último compás escrito ignora los vacíos del final', () => {
  expect(compasesEscritos(fijarCompases(vacia, 16))).toBe(1);
  expect(compasesEscritos(alternar(fijarCompases(vacia, 16), { paso: 93, pieza: 'caja' }))).toBe(2);
  expect(compasesEscritos(alargar(alternar(fijarCompases(vacia, 4), { paso: 45, midi: 60 }), { paso: 45, midi: 60 }, 48))).toBe(2);
});

test('limpiar un tramo borra sus notas y recorta la que entraba en él', () => {
  const base = [36, 60, 120].reduce((s, paso) => alternar(s, { paso, midi: 60 }), fijarCompases(vacia, 3));
  const larga = alargar(base, { paso: 36, midi: 60 }, 51);
  expect(limpiarCompases(larga, 2, 2)).toEqual({ compases: 3, partes: 12, casillas: [{ paso: 36, largo: 12, midi: 60 }, { paso: 120, largo: 3, midi: 60 }] });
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
  const s = { ...vacia, casillas: [0.5, 1.4, 99].map((fuerza, i) => ({ paso: i * 3, largo: 3, pieza: 'caja' as const, fuerza })) };
  expect(notasDe(s, 'bateria', 120).map(n => n.fuerza)).toEqual([0.5, 1.4, 1]);
});

const tresillo = dividir(vacia, 0, 0, 3).secuencia;

test('lo guardado en semicorcheas se convierte una sola vez', () => {
  const vieja = { compases: 1, casillas: [{ paso: 4, largo: 1, pieza: 'caja' }] } as never;
  const nueva = actualizar(vieja);
  expect(nueva).toEqual({ compases: 1, partes: 12, casillas: [{ paso: 12, largo: 3, pieza: 'caja' }] });
  expect(actualizar(nueva)).toBe(nueva);
});

test('un tiempo en tresillo tiene tres casillas y suena en tercios', () => {
  expect(celdasDe(tresillo).map(c => c.largo)).toEqual([4, 4, 4, ...Array(12).fill(3)]);
  const tres = [0, 4, 8].reduce((s, paso) => alternar(s, { paso, pieza: 'caja' }), tresillo);
  expect(tres.casillas.map(c => c.largo)).toEqual([4, 4, 4]);
  expect(notasDe(tres, 'bateria', 120, 100).map(n => n.inicio)).toEqual([0, expect.closeTo(1 / 6), expect.closeTo(1 / 3)]);
  expect(dividir(tresillo, 0, 0, 4).secuencia.divisiones).toBeUndefined();
});

test('al dividir, las notas van a la casilla más cercana y avisa si alguna se pierde', () => {
  const s = [3, 6].reduce((x, paso) => alternar(x, { paso, pieza: 'caja' }), vacia);
  const r = dividir(s, 0, 0, 3);
  expect(r.secuencia.casillas.map(c => [c.paso, c.largo])).toEqual([[4, 4], [8, 4]]);
  expect(r.pierde).toBe(false);
  expect(dividir(alternar(s, { paso: 9, pieza: 'caja' }), 0, 0, 3).pierde).toBe(true);
});

test('una nota larga que cambia de división no se solapa ni queda vacía', () => {
  const larga = alargar(alternar(alternar(vacia, { paso: 9, midi: 60 }), { paso: 15, midi: 60 }), { paso: 9, midi: 60 }, 12);
  expect(dividir(larga, 1, 1, 3).secuencia.casillas.map(c => [c.paso, c.largo])).toEqual([[9, 7], [16, 4]]);
});

test('copiar lleva las divisiones y acortar quita las que sobran', () => {
  const copia = copiarCompases(dividir(vacia, 1, 1, 6).secuencia, 1, 1, 1).secuencia;
  expect(copia.divisiones).toEqual({ 1: 6, 5: 6 });
  expect(fijarCompases(copia, 1).divisiones).toEqual({ 1: 6 });
});

test('humanizar mueve apenas tiempo y fuerza, siempre igual', () => {
  const casillas = [0, 3, 6, 9].flatMap(paso => [{ paso, largo: 3, pieza: 'bombo' as const }, { paso, largo: 3, pieza: 'hihat' as const }]);
  const recta = { compases: 1, casillas, partes: 12 as const };
  const derecha = notasDe(recta, 'bateria', 120);
  const humana = notasDe({ ...recta, humanizar: true }, 'bateria', 120);
  expect(humana).toEqual(notasDe({ ...recta, humanizar: true }, 'bateria', 120));
  humana.forEach((n, i) => {
    expect(Math.abs(n.inicio - derecha[i]!.inicio)).toBeLessThanOrEqual(0.012);
    expect(n.inicio).toBeGreaterThanOrEqual(0);
    expect(Math.abs(n.matiz! - 1)).toBeLessThanOrEqual(0.15);
    expect(n.fuerza).toBe(1);
  });
  expect(humana.some((n, i) => n.inicio !== derecha[i]!.inicio)).toBe(true);
  expect(new Set(humana.map(n => n.matiz)).size).toBeGreaterThan(1);
  // Lo que suena a la vez se mueve junto.
  expect(humana[0]!.inicio).toBe(humana[1]!.inicio);
  expect(derecha.every(n => n.matiz === undefined)).toBe(true);
});

test('el redoble abre con un golpe 20 % más fuerte y sigue a paso fijo entre casillas', () => {
  const casilla = (paso: number) => ({ paso, largo: 3, pieza: 'caja' as const, redoble: true as const });
  const s = { compases: 1, casillas: [casilla(12), casilla(15)], partes: 12 as const };
  const notas = notasDe(s, 'bateria', 60);
  expect(notas.length).toBe(12);
  expect(notas[0]!.inicio).toBe(1);
  notas.forEach((n, k) => expect(Math.abs(n.inicio - (1 + k * 0.045))).toBeLessThanOrEqual(0.005));
  expect(notas[0]!.matiz).toBe(1.2);
  expect(Math.abs(notas[1]!.matiz! - 0.8)).toBeLessThanOrEqual(0.032);
  notas.slice(2).forEach(n => expect(Math.abs(n.matiz! - 0.64)).toBeLessThanOrEqual(0.0256));
  expect(new Set(notas.map(n => n.tono)).size).toBe(12);
  // Una casilla suelta, aunque sea corta, da dos golpes.
  expect(notasDe({ ...s, casillas: [casilla(12)] }, 'bateria', 200).length).toBe(2);
});

test('el redoble cerrado junta más los rebotes', () => {
  const s = { compases: 1, casillas: [{ paso: 12, largo: 3, pieza: 'caja' as const, redoble: 'cerrado' as const }], partes: 12 as const };
  expect(notasDe(s, 'bateria', 60).length).toBe(8);
});

test('el redoble a medida llena su casilla y acentúa el extremo elegido', () => {
  const con = (redoble: { golpes: number; acento: number; final?: true }) =>
    notasDe({ compases: 1, casillas: [{ paso: 12, largo: 3, pieza: 'caja' as const, redoble }], partes: 12 as const }, 'bateria', 60);
  const alInicio = con({ golpes: 2, acento: 50 });
  expect(alInicio.map(n => +n.inicio.toFixed(2))).toEqual([1, 1.13]);
  expect(alInicio[0]!.matiz).toBeCloseTo(1.2);
  const alFinal = con({ golpes: 4, acento: 100, final: true });
  expect(alFinal.length).toBe(4);
  expect(alFinal[3]!.matiz).toBeCloseTo(1.6);
  expect(alFinal[0]!.matiz!).toBeLessThan(0.85);
});

test('con pedal la nota dura hasta el final del compás o hasta que se repite', () => {
  const casillas = [{ paso: 0, largo: 3, midi: 60 }, { paso: 12, largo: 3, midi: 64 }, { paso: 24, largo: 3, midi: 60 }, { paso: 48, largo: 3, midi: 60 }];
  const notas = notasDe({ compases: 2, partes: 12, pedal: [[0, 48], [48, 96]], casillas }, 'teclado', 120);
  // A 120 BPM un compás de 4/4 dura 2 s.
  expect(notas.map(n => +n.duracion.toFixed(3))).toEqual([1, 1.5, 1, 2]);
});
