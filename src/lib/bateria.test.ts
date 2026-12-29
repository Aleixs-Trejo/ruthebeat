import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { asignarTecla, cortaAbierto, etiquetaTecla, fuerzaPorDistancia, KITS, leerKit, leerTeclas, leerVista, PIEZAS, piezaPorTecla, TECLAS_INICIALES } from './bateria';

test('cada pieza tiene tecla propia y su muestra existe', () => {
  expect(new Set(Object.values(TECLAS_INICIALES)).size).toBe(PIEZAS.length);
  for (const { muestra } of PIEZAS) expect(existsSync(`public/muestras/bateria/${muestra}.mp3`)).toBe(true);
  expect(piezaPorTecla(TECLAS_INICIALES, 'Space')?.id).toBe('bombo');
  expect(piezaPorTecla(TECLAS_INICIALES, 'KeyZ')).toBeUndefined();
});

test('asignar una tecla usada las intercambia', () => {
  const teclas = asignarTecla(TECLAS_INICIALES, 'caja', 'Space');
  expect(teclas.caja).toBe('Space');
  expect(teclas.bombo).toBe('KeyS');
  expect(asignarTecla(teclas, 'caja', 'KeyZ').caja).toBe('KeyZ');
});

test('las teclas reservadas no se asignan', () => {
  for (const codigo of ['Escape', 'Tab', 'Enter', 'F5', 'ShiftLeft']) expect(asignarTecla(TECLAS_INICIALES, 'caja', codigo)).toBe(TECLAS_INICIALES);
});

test('lo guardado que no sirve no deja teclas repetidas ni inválidas', () => {
  for (const guardado of [null, '{mal', 'null', '{"caja":"Escape","aro":7}']) expect(leerTeclas(guardado)).toEqual(TECLAS_INICIALES);
  expect(leerTeclas('{"caja":"KeyZ"}').caja).toBe('KeyZ');
  expect(new Set(Object.values(leerTeclas('{"caja":"Space","aro":"Space"}'))).size).toBe(PIEZAS.length);
});

test('cada código tiene un nombre corto', () => {
  expect(['KeyA', 'Digit1', 'Numpad2', 'Space', 'Comma', 'ArrowUp'].map(etiquetaTecla)).toEqual(['A', '1', 'N2', 'Espacio', ',', '↑']);
});

test('el centro suena más fuerte que el borde', () => {
  expect(fuerzaPorDistancia(0)).toBe(1);
  expect(fuerzaPorDistancia(1)).toBe(0.55);
  expect(fuerzaPorDistancia(3)).toBe(0.55);
});

test('solo el hi-hat cerrado o de pedal corta al abierto', () => {
  expect(PIEZAS.filter(p => cortaAbierto(p.id)).map(p => p.id)).toEqual(['hihat', 'hihat-pedal']);
});

test('lo guardado que no sirve vuelve al valor inicial', () => {
  expect(leerKit('pop')).toBe('pop');
  expect(leerKit('jazz')).toBe(KITS[0]!.id);
  expect(leerKit(null)).toBe('rock');
  expect(leerVista('pads')).toBe('pads');
  expect(leerVista('x')).toBe('bateria');
});
