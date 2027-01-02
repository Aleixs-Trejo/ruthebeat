import { describe, expect, test } from 'bun:test';
import { marcar, multiplicador, VACIO, type Golpe } from './marcador';

const jugar = (golpes: Golpe[]) => golpes.reduce(marcar, VACIO);

describe('marcador', () => {
  test('a tiempo vale el doble que temprano o tarde', () => {
    expect(jugar(['justo']).puntos).toBe(100);
    expect(jugar(['temprano', 'tarde']).puntos).toBe(100);
  });

  test('el multiplicador sube cada 8 seguidos y no pasa de 4', () => {
    expect([0, 7, 8, 16, 24, 80].map(multiplicador)).toEqual([1, 1, 2, 3, 4, 4]);
    expect(jugar(Array(8).fill('justo')).puntos).toBe(900);
  });

  test('fallar o pulsar de más corta el combo y guarda el mejor', () => {
    for (const corte of ['fallado', 'demas'] as const) {
      const m = jugar(['justo', 'justo', corte, 'justo']);
      expect(m).toEqual({ combo: 1, mejor: 2, puntos: 300 });
    }
  });
});
