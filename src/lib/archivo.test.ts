import { expect, test } from 'bun:test';
import { desempaquetar, empaquetar } from './archivo';
import { nuevoProyecto, type Pista, type Proyecto } from './proyecto';

const base: Pista = { id: 'a', nombre: 'a', origen: 'archivo', volumen: 80, silenciada: false, sola: false, desfase: 0 };
const escrita: Pista = { ...base, id: 'b', origen: 'bateria', kit: 'rock', paneo: -40, secuencia: { partes: 12, divisiones: { 1: 3 }, compases: 2, casillas: [{ paso: 3, largo: 1, pieza: 'caja', fuerza: 0.5 }] }, notas: [{ inicio: 0.5, duracion: 0, pieza: 'caja', fuerza: 0.5 }] };
const proyecto: Proyecto = { ...nuevoProyecto('Prueba', 1), bpm: 100, swing: 33, volumen: 70, pistas: [base, escrita] };
const audio = { id: 'a', datos: new Uint8Array([1, 2, 3]), segundos: 1.5 };

test('lo que se guarda se vuelve a abrir igual', () => {
  const leido = desempaquetar(empaquetar(proyecto, [audio]));
  expect(leido.proyecto).toEqual(proyecto);
  expect(leido.audios).toEqual([audio]);
});

test('rechaza archivos ajenos, cortados o incompletos', () => {
  const bueno = empaquetar(proyecto, [audio]);
  expect(() => desempaquetar(new TextEncoder().encode('hola mundo'))).toThrow();
  expect(() => desempaquetar(bueno.slice(0, -1))).toThrow();
  expect(() => desempaquetar(bueno.slice(0, 20))).toThrow();
  // La pista de audio sin su audio.
  expect(() => desempaquetar(empaquetar(proyecto, []))).toThrow();
});

test('rechaza datos fuera de rango y descarta lo que sobra', () => {
  const con = (cambio: object) => () => desempaquetar(empaquetar({ ...proyecto, ...cambio } as Proyecto, [audio]));
  const pista = (cambio: object) => con({ pistas: [base, { ...escrita, ...cambio }] });
  for (const malo of [con({ nombre: 5 }), con({ bpm: 9999 }), con({ pistas: Array(9).fill(base) }), con({ pistas: [base, base] }), pista({ volumen: 500 }), pista({ origen: 'x' }), pista({ kit: 'x' }), pista({ secuencia: { compases: 999, casillas: [] } }), pista({ notas: [{ inicio: -1, duracion: 0 }] })])
    expect(malo).toThrow();
  expect(pista({ intruso: 1 })().proyecto.pistas[1]).not.toHaveProperty('intruso');
});

test('rechaza audios sin duración y casillas partidas', () => {
  expect(() => desempaquetar(empaquetar(proyecto, [{ ...audio, segundos: 0 }]))).toThrow();
  for (const secuencia of [{ compases: 1.3, casillas: [] }, { compases: 1, casillas: [{ paso: 0.5, largo: 1 }] }])
    expect(() => desempaquetar(empaquetar({ ...proyecto, pistas: [base, { ...escrita, secuencia } as never] }, [audio]))).toThrow();
});

test('abre lo guardado en semicorcheas y rechaza divisiones imposibles', () => {
  const con = (secuencia: unknown) => desempaquetar(empaquetar({ ...proyecto, pistas: [base, { ...escrita, secuencia } as never] }, [audio])).proyecto.pistas[1]!.secuencia;
  expect(con({ compases: 1, casillas: [{ paso: 15, largo: 1, pieza: 'caja' }] })).toEqual({ compases: 1, partes: 12, casillas: [{ paso: 45, largo: 3, pieza: 'caja' }] });
  for (const divisiones of [{ 0: 5 }, { 4: 3 }, { x: 3 }]) expect(() => con({ partes: 12, compases: 1, casillas: [], divisiones })).toThrow();
});

test('el compás viaja en el archivo y uno desconocido se rechaza', () => {
  const vacio = { ...nuevoProyecto('x', 1), bpm: 120 };
  const compas = { general: '6/8' as const, cambios: { 2: '7/8' as const } };
  expect(desempaquetar(empaquetar({ ...vacio, compas }, [])).proyecto.compas).toEqual(compas);
  expect(() => desempaquetar(empaquetar({ ...vacio, compas: { general: '9/8' } as never }, []))).toThrow();
});
