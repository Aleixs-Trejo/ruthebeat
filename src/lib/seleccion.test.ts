import { expect, test } from 'bun:test';
import { PIEZAS, type IdPieza } from './bateria';
import { alargar, alternar, dividir, fijarCompases, notasDe, secuenciaVacia, type Secuencia } from './secuencia';
import { abarcar, conGolpe, copiar, enRecuadro, filaDe, frenar, pegar, quitar, todo } from './seleccion';

const poner = (s: Secuencia, ...c: { paso: number; pieza?: IdPieza; midi?: number; fuerza?: number }[]) => c.reduce(alternar<Secuencia>, s);
const caja = filaDe({ pieza: 'caja' });
const r = { pasoDesde: 0, pasoHasta: 12, filaDesde: caja, filaHasta: caja };
const base = poner(secuenciaVacia(), { paso: 3, pieza: 'caja', fuerza: 1.4 });
const clip = copiar(enRecuadro(base, r), r);
const pasos = (s: Secuencia) => s.casillas.map(c => c.paso).sort((a, b) => a - b);

test('el recuadro toma las notas que toca', () => {
  const larga = alargar(poner(secuenciaVacia(), { paso: 0, midi: 60 }), { paso: 0, midi: 60 }, 9);
  expect(enRecuadro(larga, { pasoDesde: 6, pasoHasta: 9, filaDesde: -60, filaHasta: -60 })).toHaveLength(1);
});

test('pegar conserva silencios y fuerza', () => {
  const { secuencia, pegadas } = pegar(base, clip, 12, caja, 'bateria');
  expect(pasos(secuencia)).toEqual([3, 15]);
  expect(pegadas[0]!.fuerza).toBe(1.4);
});

test('pegar más allá del final agrega compases', () => {
  expect(pegar(base, clip, 48, caja, 'bateria').secuencia.compases).toBe(2);
});

test('pasado el compás 256 se descarta', () => {
  const p = pegar(base, clip, 256 * 48, caja, 'bateria');
  expect(p.descarta).toBe(true);
  expect(p.pegadas).toEqual([]);
  expect(p.secuencia.compases).toBe(1);
});

test('una fila o un paso fuera de rango se descartan', () => {
  expect(pegar(base, clip, 0, PIEZAS.length, 'bateria').descarta).toBe(true);
  expect(pegar(base, clip, -12, caja, 'bateria').descarta).toBe(true);
});

test('en otra fila el teclado transporta', () => {
  const s = poner(secuenciaVacia(), { paso: 0, midi: 60 });
  const p = copiar(s.casillas, todo(s)!);
  expect(pegar(s, p, 12, -62, 'teclado').pegadas[0]!.midi).toBe(62);
});

test('lo pegado reemplaza y recorta lo que se cruza', () => {
  const larga = alargar(poner(secuenciaVacia(), { paso: 0, midi: 60 }), { paso: 0, midi: 60 }, 45);
  const corta = poner(secuenciaVacia(), { paso: 0, midi: 60 });
  const p = pegar(larga, copiar(corta.casillas, todo(corta)!), 12, -60, 'teclado');
  expect(p.secuencia.casillas.map(c => [c.paso, c.largo])).toEqual([[0, 12], [12, 3]]);
});

test('en tresillos se ajusta a la casilla y avisa', () => {
  const p = pegar(dividir(base, 1, 1, 3).secuencia, clip, 12, caja, 'bateria');
  expect(p.ajusta).toBe(true);
  expect(p.pegadas[0]!.paso).toBe(16);
});

test('mover es quitar y pegar', () => {
  expect(pasos(pegar(quitar(base, base.casillas), clip, 12, caja, 'bateria').secuencia)).toEqual([15]);
});

test('sin notas no hay nada que seleccionar', () => {
  expect(todo(secuenciaVacia())).toBeUndefined();
});

test('el recuadro crece hasta cubrir las notas que toca: duplicar no recorta el original', () => {
  const larga = alargar(poner(secuenciaVacia(), { paso: 0, midi: 60 }), { paso: 0, midi: 60 }, 21);
  const toque = { pasoDesde: 12, pasoHasta: 15, filaDesde: -60, filaHasta: -60 };
  const notas = enRecuadro(larga, toque);
  const amplio = abarcar(toque, notas);
  expect([amplio.pasoDesde, amplio.pasoHasta]).toEqual([0, 24]);
  const p = pegar(larga, copiar(notas, amplio), amplio.pasoHasta, -60, 'teclado');
  expect(p.secuencia.casillas.map(c => [c.paso, c.largo])).toEqual([[0, 24], [24, 24]]);
});

test('al mover, la selección se frena en los bordes sin perder notas', () => {
  const s = poner(secuenciaVacia(), { paso: 0, pieza: 'crash' }, { paso: 6, pieza: 'caja' });
  expect(frenar(s.casillas, -6, -3, 'bateria', 48)).toEqual({ dPaso: 0, dFila: 0 });
  expect(frenar(s.casillas, 100, 100, 'bateria', 48)).toEqual({ dPaso: 39, dFila: PIEZAS.length - 1 - caja });
  const tecla = poner(secuenciaVacia(), { paso: 0, midi: 108 });
  expect(frenar(tecla.casillas, 3, -5, 'teclado', 48)).toEqual({ dPaso: 3, dFila: 0 });
});

test('avisa aparte si dos notas caen en la misma casilla', () => {
  const s = poner(secuenciaVacia(), { paso: 0, pieza: 'caja' }, { paso: 3, pieza: 'caja' }, { paso: 6, pieza: 'caja' }, { paso: 9, pieza: 'caja' });
  const p = pegar(dividir(s, 1, 1, 3).secuencia, copiar(s.casillas, r), 12, caja, 'bateria');
  expect(p.pierde).toBe(true);
});

test('recortar una nota en el último compás cuenta como descarte', () => {
  const larga = alargar(poner(secuenciaVacia(), { paso: 0, midi: 60 }), { paso: 0, midi: 60 }, 21);
  expect(pegar(larga, copiar(larga.casillas, todo(larga)!), 256 * 48 - 12, -60, 'teclado').descarta).toBe(true);
});

test('agregar un compás conserva las mismas notas, así sigue la selección', () => {
  expect(fijarCompases(base, 2).casillas[0]).toBe(base.casillas[0]!);
});

test('la fuerza se cambia en las notas elegidas y normal no guarda nada', () => {
  const fuerte = conGolpe(base, base.casillas, { fuerza: 0.5 });
  expect(fuerte.notas.map(c => c.fuerza)).toEqual([0.5]);
  expect(fuerte.secuencia.casillas).toEqual(fuerte.notas);
  expect(conGolpe(fuerte.secuencia, fuerte.notas, { fuerza: 1 }).notas[0]).not.toHaveProperty('fuerza');
});

test('el flame suena como un golpe suave justo antes, y viaja al copiar', () => {
  const f = conGolpe(base, base.casillas, { flame: true }).secuencia;
  const [previo, golpe] = notasDe(f, 'bateria', 120);
  expect([golpe!.inicio - previo!.inicio, previo!.fuerza! < golpe!.fuerza!]).toEqual([expect.closeTo(0.03), true]);
  expect(pegar(f, copiar(f.casillas, r), 12, caja, 'bateria').pegadas[0]!.flame).toBe(true);
});

test('un flame en el primer tiempo atrasa el golpe principal', () => {
  const s = conGolpe(poner(secuenciaVacia(), { paso: 0, pieza: 'caja' }), [], {}).secuencia;
  const f = conGolpe(s, s.casillas, { flame: true }).secuencia;
  expect(notasDe(f, 'bateria', 120).map(n => n.inicio)).toEqual([0, 0.03]);
});

test('las notas de teclado suenan con su fuerza', () => {
  const s = conGolpe(poner(secuenciaVacia(), { paso: 0, midi: 60 }, { paso: 12, midi: 62 }), [], {}).secuencia;
  const suave = conGolpe(s, [s.casillas[0]!], { fuerza: 0.5 }).secuencia;
  expect(notasDe(suave, 'teclado', 120).map(n => n.fuerza)).toEqual([0.5, undefined]);
});
