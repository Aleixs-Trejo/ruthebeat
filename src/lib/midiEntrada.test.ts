import { expect, test } from 'bun:test';
import { leerMensaje } from './midiEntrada';

test('entiende pulsar, soltar y el pedal en cualquier canal', () => {
  expect(leerMensaje([0x93, 60, 100])).toEqual({ tipo: 'pulsar', midi: 60 });
  expect(leerMensaje([0x90, 60, 0])).toEqual({ tipo: 'levantar', midi: 60 });
  expect(leerMensaje([0x80, 60, 40])).toEqual({ tipo: 'levantar', midi: 60 });
  expect(leerMensaje([0xb0, 64, 127])).toEqual({ tipo: 'pedal', pisado: true });
  expect(leerMensaje([0xf8])).toBeNull();
});
