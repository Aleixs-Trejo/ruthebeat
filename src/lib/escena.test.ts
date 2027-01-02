import { describe, expect, test } from 'bun:test';
import { bordesDeCarril, escala, escenaDe, punto } from './escena';

describe('escena', () => {
  const escena = escenaDe(500, 800, 300, 100);

  test('la línea de toque queda donde se pide y el fondo en el techo', () => {
    expect(punto(escena, -1, 0)).toEqual({ x: 200, y: 800, s: 1 });
    expect(punto(escena, 0, 1).y).toBeCloseTo(100);
  });

  test('lo lejano se ve más angosto y lo pasado no crece sin límite', () => {
    expect(punto(escena, 1, 1).x).toBeLessThan(punto(escena, 1, 0).x);
    expect(escala(-5)).toBe(escala(-0.2));
    expect(escala(-5)).toBeGreaterThan(0);
  });

  test('los carriles cubren la pista sin huecos', () => {
    expect(bordesDeCarril(0, 4)).toEqual([-1, -0.5]);
    expect(bordesDeCarril(3, 4)).toEqual([0.5, 1]);
    expect(bordesDeCarril(0, 1)).toEqual([-1, 1]);
  });
});
