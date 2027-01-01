import { expect, test } from 'bun:test';
import { aMidi } from './midi';
import { nuevoProyecto, type Pista } from './proyecto';

const pista = (cambio: Partial<Pista>): Pista => ({ id: 'a', nombre: 'uno', origen: 'teclado', volumen: 100, silenciada: false, sola: false, desfase: 0, ...cambio });

const texto = (b: Uint8Array) => String.fromCharCode(...b);

test('sin notas no hay archivo', () => {
  expect(aMidi({ ...nuevoProyecto('x', 0), pistas: [pista({ origen: 'archivo' })] })).toBeNull();
});

test('una pista de tempo y una por pista de notas; la batería va en el canal 10', () => {
  const b = aMidi({
    ...nuevoProyecto('x', 0),
    bpm: 120,
    pistas: [pista({ notas: [{ inicio: 0.5, duracion: 0.5, midi: 60 }] }), pista({ nombre: 'dos', origen: 'bateria', notas: [{ inicio: 0, duracion: 0, pieza: 'caja', fuerza: 0.5 }] })],
  })!;
  expect(texto(b.slice(0, 4))).toBe('MThd');
  expect([...b.slice(8, 14)]).toEqual([0, 1, 0, 3, 1, 224]);
  expect(texto(b).split('MTrk').length - 1).toBe(3);
  const crudo = [...b].join();
  // 120 BPM son 500000 µs por negra.
  expect(crudo).toContain('255,81,3,7,161,32');
  // Do central en la negra 1 (480 tics), velocidad 90.
  expect(crudo).toContain('131,96,144,60,90');
  // Caja (38) por el canal 10, a media fuerza.
  expect(crudo).toContain('0,153,38,45');
});
