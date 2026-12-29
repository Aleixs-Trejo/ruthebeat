import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { MUESTRAS } from './muestras';

test('cada nota declarada tiene su archivo', () => {
  for (const { carpeta, notas } of Object.values(MUESTRAS)) {
    for (const archivo of Object.values(notas)) expect(existsSync(`public/muestras/${carpeta}/${archivo}`)).toBe(true);
  }
});

test('las notas con sostenido apuntan al archivo sin almohadilla', () => {
  expect(MUESTRAS.piano.notas['D#1']).toBe('Ds1.mp3');
});
