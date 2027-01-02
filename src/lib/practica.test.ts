import { expect, test } from 'bun:test';
import { enTramo, partituraDe, peores, puntaje, pulsar, vencer } from './practica';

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

test('un tramo a media velocidad: empieza en cero y los tiempos se estiran', () => {
  const objetivos = [1, 2, 3, 4].map(en => ({ en, carril: 0 }));
  expect(enTramo(objetivos, 2, 4, 0.5)).toEqual([{ en: 0, carril: 0, original: 2 }, { en: 2, carril: 0, original: 3 }]);
  expect(enTramo(objetivos, 10, 12, 1)).toEqual([]);
});

test('los compases con más fallos, de peor a mejor y como mucho tres', () => {
  const fallo = (original: number) => ({ en: 0, carril: 0, original, estado: 'fallado' as const });
  const objetivos = [fallo(0.5), fallo(2.5), fallo(2.6), fallo(4), fallo(6), { ...fallo(8), estado: 'justo' as const }];
  expect(peores(objetivos, [0, 2, 4, 6, 8])).toEqual([{ compas: 2, fallos: 2 }, { compas: 1, fallos: 1 }, { compas: 3, fallos: 1 }]);
});
