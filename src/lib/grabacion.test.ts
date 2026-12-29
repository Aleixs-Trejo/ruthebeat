import { expect, test } from 'bun:test';
import { codificarWav, limpiarNombre, moverFin, moverInicio, nombrePorDefecto, picos, queAgarra, reloj } from './grabacion';

test('el nombre por defecto lleva fecha y hora locales', () => {
  expect(nombrePorDefecto(new Date(2026, 11, 29, 11, 35))).toBe('ruthebeat-202612291135');
  expect(nombrePorDefecto(new Date(2027, 0, 5, 9, 7))).toBe('ruthebeat-202701050907');
});

test('quita caracteres que un archivo no admite', () => {
  expect(limpiarNombre('  mi/canción: "uno"?  ', 'x')).toBe('micanción uno');
  expect(limpiarNombre('tema.', 'x')).toBe('tema');
  for (const vacio of ['', '   ', '///', '..']) expect(limpiarNombre(vacio, 'x')).toBe('x');
  expect(limpiarNombre('a'.repeat(300), 'x')).toHaveLength(100);
});

test('las marcas del recorte dejan al menos medio segundo', () => {
  expect(moverInicio(-1, 10)).toBe(0);
  expect(moverInicio(12, 10)).toBe(9.5);
  expect(moverFin(1, 3, 10)).toBe(3.5);
  expect(moverFin(99, 3, 10)).toBe(10);
});

test('muestra el tiempo como minutos y segundos', () => {
  expect(reloj(0)).toBe('0:00');
  expect(reloj(75.9)).toBe('1:15');
});

test('resume la onda en picos de 0 a 1', () => {
  const izquierda = new Float32Array([0, 0.5, -1, 0.25]);
  const derecha = new Float32Array([0.1, 0, 0, -0.75]);
  expect(picos([izquierda, derecha], 2)).toEqual([0.5, 1]);
  expect(picos([new Float32Array(0)], 3)).toEqual([0, 0, 0]);
});

test('arma un WAV de 16 bits intercalado y sin desbordar', () => {
  const vista = new DataView(codificarWav([new Float32Array([1, -2]), new Float32Array([0, 0.5])], 44100));
  const texto = (desde: number) => String.fromCharCode(...[0, 1, 2, 3].map(i => vista.getUint8(desde + i)));
  expect([texto(0), texto(8), texto(36)]).toEqual(['RIFF', 'WAVE', 'data']);
  expect(vista.byteLength).toBe(44 + 8);
  expect(vista.getUint32(4, true)).toBe(36 + 8);
  expect(vista.getUint16(22, true)).toBe(2);
  expect(vista.getUint32(24, true)).toBe(44100);
  expect(vista.getUint32(40, true)).toBe(8);
  expect([44, 46, 48, 50].map(i => vista.getInt16(i, true))).toEqual([32767, 0, -32768, 16383]);
});

test('decide qué se arrastra según dónde se toca la onda', () => {
  const marcas = { inicio: 0, fin: 300, posicion: 0 };
  expect(queAgarra(5, 60, marcas)).toBe('inicio');
  expect(queAgarra(290, 60, marcas)).toBe('fin');
  // El tirador de la línea de tiempo está arriba y gana aunque coincida con un borde.
  expect(queAgarra(5, 6, marcas)).toBe('posicion');
  expect(queAgarra(150, 60, marcas)).toBe('posicion');
});

test('con las dos marcas cerca elige la más próxima', () => {
  const marcas = { inicio: 100, fin: 120, posicion: 100 };
  expect(queAgarra(104, 60, marcas)).toBe('inicio');
  expect(queAgarra(117, 60, marcas)).toBe('fin');
});
