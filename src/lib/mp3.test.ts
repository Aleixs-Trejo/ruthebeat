import { expect, test } from 'bun:test';
import { codificarMp3 } from './mp3';

test('produce un MP3 con cabecera válida y tamaño acorde', async () => {
  const tono = Float32Array.from({ length: 44100 }, (_, i) => Math.sin((i * 2 * Math.PI * 440) / 44100) * 0.5);
  const partes = await codificarMp3([tono, tono], 44100);
  const bytes = new Uint8Array(await new Blob(partes).arrayBuffer());
  expect(bytes[0]).toBe(0xff);
  expect(bytes[1]! & 0xe0).toBe(0xe0);
  // 1 segundo a 192 kbps son unos 24 KB.
  expect(bytes.length).toBeGreaterThan(20000);
  expect(bytes.length).toBeLessThan(30000);
});
