import { expect, test } from 'bun:test';
import { alinear, audibles, fundir, mezclarPistas, nuevoProyecto, recortarEnSitio, unirGeneradas, type Pista, moverEnLista, limitar } from './proyecto';

const pista = (cambio: Partial<Pista>): Pista => ({ id: 'a', nombre: 'a', origen: 'teclado', volumen: 100, silenciada: false, sola: false, desfase: 0, ...cambio });
const onda = (...m: number[]) => Float32Array.from(m);

test('un proyecto sin nombre recibe uno', () => {
  expect(nuevoProyecto('  ', 5)).toMatchObject({ nombre: 'Mi canción', bpm: null, modificado: 5, pistas: [] });
});

test('silencio y solo deciden qué suena', () => {
  const [a, b, c] = [pista({ id: 'a' }), pista({ id: 'b', sola: true }), pista({ id: 'c', sola: true, silenciada: true })];
  expect(audibles([a, pista({ id: 'm', silenciada: true })])).toEqual([a]);
  expect(audibles([a, b, c])).toEqual([b]);
});

test('la mezcla suma con volumen y llega hasta la más larga', () => {
  const mezcla = mezclarPistas(
    [
      { canales: [onda(0.25, 0.25)], volumen: 100, desfase: 0 },
      { canales: [onda(0.5), onda(0.25)], volumen: 50, desfase: 0 },
    ],
    1000,
  )!;
  expect(mezcla.map(c => [...c])).toEqual([[0.5, 0.25], [0.375, 0.25]]);
  expect(mezclarPistas([], 1000)).toBeNull();
});

test('el desfase atrasa o recorta el inicio', () => {
  const una = (desfase: number) => [...mezclarPistas([{ canales: [onda(0.5, 0.25)], volumen: 100, desfase }], 1000)![0]!];
  expect(una(1)).toEqual([0, 0.5, 0.25]);
  expect(una(-1)).toEqual([0.25]);
  expect(una(-1000)).toEqual([0]);
});

test('la mezcla que pasa de 1 se limita', () => {
  const fuerte = { canales: [onda(1, 0.5)], volumen: 100, desfase: 0 };
  expect([...mezclarPistas([fuerte, fuerte], 1000)![0]!].map(x => +x.toFixed(2))).toEqual([1, 0.51]);
});

test('alinear quita el retraso del inicio', () => {
  expect(alinear([onda(1, 2, 3)], 2).map(c => [...c])).toEqual([[3]]);
});

test('recortar en sitio calla lo de fuera sin mover lo de dentro', () => {
  expect(recortarEnSitio([onda(1, 2, 3, 4)], 1, 3).map(c => [...c])).toEqual([[0, 2, 3]]);
});

test('al guardar lo generado no revive una pista borrada ni pisa lo editado', () => {
  const guardadas = [pista({ id: 'a', volumen: 30 })];
  const unidas = unirGeneradas(guardadas, [
    { pista: pista({ id: 'a', volumen: 100, notas: [] }) },
    { pista: pista({ id: 'borrada' }) },
    { pista: pista({ id: 'n' }), nueva: true },
  ]);
  expect(unidas.lista.map(p => [p.id, p.volumen])).toEqual([['a', 30], ['n', 100]]);
  expect(unidas.lista[0]!.notas).toEqual([]);
  expect(unidas.escritas).toEqual(['a', 'n']);
});

test('el paneo reparte la pista entre los dos lados', () => {
  const [izq, der] = mezclarPistas([{ canales: [onda(0.5)], volumen: 100, desfase: 0, paneo: 100 }], 1000)!;
  expect([izq![0], der![0]]).toEqual([0, 0.5]);
});

test('los fundidos suben desde cero y bajan hasta cero sin tocar el original', () => {
  const original = onda(1, 1, 1, 1, 1);
  expect([...fundir([original], 2, 1, 1)[0]!]).toEqual([0, 0.5, 1, 0.5, 0]);
  expect(original[0]).toBe(1);
});

test('el fundido de salida termina donde termina el sonido, no en la cola muda', () => {
  expect([...fundir([onda(1, 1, 1, 1, 0, 0)], 2, 0, 1)[0]!]).toEqual([1, 1, 0.5, 0, 0, 0]);
});

test('mover una pista la cambia de lugar sin salirse', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const ids = (l: { id: string }[]) => l.map(x => x.id).join('');
  expect(ids(moverEnLista(lista, 'b', -1))).toBe('bac');
  expect(ids(moverEnLista(lista, 'b', 1))).toBe('acb');
  expect(moverEnLista(lista, 'a', -1)).toBe(lista);
  expect(moverEnLista(lista, 'x', 1)).toBe(lista);
});

test('el limitador baja solo los picos y deja el resto igual', () => {
  const frecuencia = 1000;
  const fuerte = new Float32Array(1000).fill(0.5);
  fuerte[500] = 2;
  const otro = new Float32Array(1000).fill(0.5);
  const [a, b] = limitar([fuerte, otro], frecuencia) as [Float32Array, Float32Array];
  expect(a[500]).toBeCloseTo(1);
  // Los dos canales bajan a la vez para no mover el paneo.
  expect(b[500]).toBeCloseTo(0.25);
  expect(a[0]).toBe(0.5);
  expect(a[999]).toBe(0.5);
  expect(a.every(x => Math.abs(x) <= 1)).toBe(true);
});
