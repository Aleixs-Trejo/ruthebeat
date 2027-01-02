import { expect, test } from 'bun:test';
import { leerMensaje } from './midiEntrada';

test('entiende pulsar, soltar y el pedal en cualquier canal', () => {
  expect(leerMensaje([0x93, 60, 100])).toEqual({ tipo: 'pulsar', midi: 60, fuerza: 1 });
  // Fuerza de la tecla: 100 suena como siempre y lo muy suave se sigue oyendo.
  expect(leerMensaje([0x90, 60, 127])).toEqual({ tipo: 'pulsar', midi: 60, fuerza: 1.27 });
  expect(leerMensaje([0x90, 60, 1])).toEqual({ tipo: 'pulsar', midi: 60, fuerza: 0.2 });
  expect(leerMensaje([0x90, 60, 0])).toEqual({ tipo: 'levantar', midi: 60 });
  expect(leerMensaje([0x80, 60, 40])).toEqual({ tipo: 'levantar', midi: 60 });
  expect(leerMensaje([0xb0, 64, 127])).toEqual({ tipo: 'pedal', pisado: true });
  expect(leerMensaje([0xf8])).toBeNull();
});
