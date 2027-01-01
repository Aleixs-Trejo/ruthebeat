import { expect, test } from 'bun:test';
import { partituraDe, puntaje, pulsar, vencer } from './practica';

const golpe = (inicio: number, pieza: 'bombo' | 'caja') => ({ inicio, duracion: 0, pieza });

test('un carril por pieza y un redoble cuenta como un golpe', () => {
  const p = partituraDe({ notas: [golpe(1, 'caja'), golpe(0, 'bombo'), golpe(1.045, 'caja'), golpe(1.09, 'caja')], desfase: 0 })!;
  expect(p.carriles.map(c => c.pieza)).toEqual(['caja', 'bombo']);
  expect(p.objetivos).toEqual([{ en: 0, carril: 1 }, { en: 1, carril: 0 }]);
});

test('más de 12 notas distintas no caben', () => {
  expect(partituraDe({ notas: Array.from({ length: 13 }, (_, i) => ({ inicio: i, duracion: 1, midi: 60 + i })), desfase: 0 })).toBeNull();
});

test('juzga a tiempo, temprano, tarde y fallado', () => {
  const objetivos = [1, 2, 3, 4].map(en => ({ en, carril: 0 }));
  expect(pulsar(objetivos, 0, 1.05)!.estado).toBe('justo');
  expect(pulsar(objetivos, 0, 1.9)!.estado).toBe('temprano');
  expect(pulsar(objetivos, 0, 3.1)!.estado).toBe('tarde');
  // Fuera de la ventana, otro carril o ya tocada.
  expect(pulsar(objetivos, 0, 3.6)).toBeNull();
  expect(pulsar(objetivos, 1, 4)).toBeNull();
  expect(pulsar(objetivos, 0, 1)).toBeNull();
  vencer(objetivos, 10);
  expect((objetivos[3] as { estado?: string }).estado).toBe('fallado');
  expect(puntaje(objetivos, 0)).toBe(50);
  expect(puntaje(objetivos, 4)).toBe(25);
});
