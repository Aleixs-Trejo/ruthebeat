import { expect, test } from 'bun:test';
import { EFECTOS, efectosIniciales, escalar, leerEfectos, alternar, moverPerilla, restablecer } from './efectos';

test('cada efecto tiene tres perillas, apagado de inicio', () => {
  expect(EFECTOS.map(e => e.id)).toEqual(['compresor', 'wah', 'distorsion', 'bitcrusher', 'ecualizador', 'chorus', 'phaser', 'tremolo', 'eco', 'reverb']);
  for (const efecto of EFECTOS) {
    expect(efecto.controles).toHaveLength(3);
    expect(efectosIniciales()[efecto.id].activo).toBe(false);
  }
});

test('escala el 0 a 100 de la perilla al rango del audio', () => {
  expect(escalar(0, 50, 1000)).toBe(50);
  expect(escalar(100, 50, 1000)).toBe(1000);
  expect(escalar(50, 0, 1)).toBe(0.5);
});

test('lee lo guardado, acotando valores', () => {
  const guardado = JSON.stringify({ eco: { activo: true, valores: [10, 500, -3] } });
  const leido = leerEfectos(guardado);
  expect(leido.eco).toEqual({ activo: true, valores: [10, 100, 0] });
  expect(leido.reverb).toEqual(efectosIniciales().reverb);
});

test('cualquier basura vuelve a lo predeterminado', () => {
  for (const valor of [null, '', 'x', 'null', '[]', '{"eco":5}', '{"eco":{"activo":"si","valores":["a",null]}}']) {
    expect(leerEfectos(valor)).toEqual(efectosIniciales());
  }
});

test('encender, mover y restablecer no cambian el estado original', () => {
  const base = efectosIniciales();
  const movido = moverPerilla(base, 'eco', 0, 140);
  expect(movido.eco).toEqual({ activo: true, valores: [100, 60, 70] });
  expect(alternar(movido, 'eco').eco.activo).toBe(false);
  expect(restablecer(movido, 'eco').eco).toEqual({ activo: true, valores: [30, 60, 70] });
  expect(base.eco.activo).toBe(false);
});
