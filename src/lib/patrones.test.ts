import { expect, test } from 'bun:test';
import { PATRONES, patronesPara, ponerPatron } from './patrones';
import { reacomodar, secuenciaVacia } from './secuencia';

const rock = PATRONES.find(p => p.id === 'rock')!;

test('llena todos los compases y reemplaza lo que había', () => {
  const s = { ...secuenciaVacia(), compases: 2, casillas: [{ paso: 3, largo: 3, pieza: 'crash' as const }], divisiones: { 0: 3 as const } };
  const { secuencia, reemplaza } = ponerPatron(s, rock);
  expect(reemplaza).toBe(true);
  expect(secuencia.divisiones).toBeUndefined();
  expect(secuencia.casillas.some(c => c.pieza === 'crash')).toBe(false);
  expect(secuencia.casillas.filter(c => c.pieza === 'caja').map(c => c.paso)).toEqual([12, 36, 60, 84]);
  expect(ponerPatron(secuenciaVacia(), rock).reemplaza).toBe(false);
});

test('solo toca los compases de su medida', () => {
  const mixta = reacomodar({ ...secuenciaVacia(), compases: 2, casillas: [{ paso: 0, largo: 3, pieza: 'crash' }] }, { general: '6/8', cambios: { 1: '4/4' } }).secuencia;
  const { secuencia } = ponerPatron(mixta, rock);
  expect(secuencia.casillas.filter(c => c.paso < 36).map(c => c.pieza)).toEqual(['crash']);
  expect(secuencia.casillas.filter(c => c.pieza === 'caja').map(c => c.paso)).toEqual([48, 72]);
  expect(patronesPara(mixta).length).toBe(PATRONES.length);
  expect(patronesPara(secuenciaVacia()).map(p => p.compas)).not.toContain('6/8');
});
