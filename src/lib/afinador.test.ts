import { expect, test } from 'bun:test';
import { aNota, detectarFrecuencia } from './afinador';

const FS = 48000;
// Con armónicos fuertes, como una cuerda: lo difícil es no confundir la octava.
const cuerda = (hz: number) => Float32Array.from({ length: 4096 }, (_, i) => {
  const fase = (2 * Math.PI * hz * i) / FS;
  return 0.3 * Math.sin(fase) + 0.3 * Math.sin(2 * fase) + 0.1 * Math.sin(3 * fase);
});

test('encuentra las cuerdas de la guitarra y el bajo', () => {
  for (const hz of [41.2, 82.41, 110, 146.83, 196, 246.94, 329.63, 880]) expect(Math.abs(aNota(detectarFrecuencia(cuerda(hz), FS)!).centesimas - aNota(hz).centesimas)).toBeLessThanOrEqual(3);
});

test('silencio y ruido no dan nota', () => {
  expect(detectarFrecuencia(new Float32Array(4096), FS)).toBeNull();
  let semilla = 1;
  const ruido = Float32Array.from({ length: 4096 }, () => (semilla = (semilla * 16807) % 2147483647) / 2147483647 - 0.5);
  expect(detectarFrecuencia(ruido, FS)).toBeNull();
});

test('nombra la nota y cuánto se desvía', () => {
  expect(aNota(440)).toEqual({ nombre: 'A4', centesimas: 0 });
  expect(aNota(82.41)).toEqual({ nombre: 'E2', centesimas: 0 });
  expect(aNota(445).centesimas).toBe(20);
});
