import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync } from 'node:fs';
import { GUIAS, type Tema } from './ayuda';

const temas: Tema[] = Object.values(GUIAS).flatMap(g => g.temas);
const esperadas = temas.flatMap(t => [`${t.id}-escritorio.webp`, ...(t.soloEscritorio ? [] : [`${t.id}-movil.webp`])]);

describe('ayuda', () => {
  test('cada tema tiene su captura (`bun run capturas`)', () => {
    expect(esperadas.filter(f => !existsSync(`public/ayuda/${f}`))).toEqual([]);
  });

  test('no quedan capturas de temas que ya no existen', () => {
    expect(readdirSync('public/ayuda').filter(f => !esperadas.includes(f))).toEqual([]);
  });

  test('no se repiten los temas', () => {
    expect(new Set(temas.map(t => t.id)).size).toBe(temas.length);
  });
});
