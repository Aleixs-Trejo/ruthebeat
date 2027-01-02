import { expect, test } from 'bun:test';
import { crearVoces } from './voces';

const preparar = () => {
  const log: string[] = [];
  const voces = crearVoces({ atacar: m => log.push(`+${m}`), soltar: m => log.push(`-${m}`) });
  return { log, voces };
};

test('suena al pulsar y calla al levantar', () => {
  const { log, voces } = preparar();
  voces.pulsar('a', 60);
  voces.levantar('a');
  voces.levantar('a');
  expect(log).toEqual(['+60', '-60']);
});

test('deslizar cambia de nota y quedarse en la misma no la repite', () => {
  const { log, voces } = preparar();
  voces.pulsar('a', 60);
  voces.pulsar('a', 60);
  voces.pulsar('a', 62);
  expect(log).toEqual(['+60', '-60', '+62']);
});

test('una nota pulsada por dos dedos calla al soltar el último', () => {
  const { log, voces } = preparar();
  voces.pulsar('a', 60);
  voces.pulsar('b', 60);
  voces.levantar('a');
  expect(log).toEqual(['+60', '-60', '+60']);
  voces.levantar('b');
  expect(log.at(-1)).toBe('-60');
});

test('con sustain la nota sigue hasta quitar el pedal', () => {
  const { log, voces } = preparar();
  voces.sustain(true);
  voces.pulsar('a', 60);
  voces.levantar('a');
  expect(log).toEqual(['+60']);
  expect(voces.pulsadas()).toEqual([]);
  voces.sustain(false);
  expect(log).toEqual(['+60', '-60']);
});

test('quitar el pedal no corta lo que se sigue pulsando', () => {
  const { log, voces } = preparar();
  voces.sustain(true);
  voces.pulsar('a', 60);
  voces.sustain(false);
  expect(log).toEqual(['+60']);
});

test('soltar todo no deja notas colgadas, ni con pedal', () => {
  const { log, voces } = preparar();
  voces.sustain(true);
  voces.pulsar('a', 60);
  voces.pulsar('b', 64);
  voces.levantar('a');
  voces.soltarTodo();
  expect(log.filter(x => x.startsWith('-')).sort()).toEqual(['-60', '-64']);
});

test('la fuerza de la tecla llega al ataque; sin ella es la normal', () => {
  const ataques: [number, number][] = [];
  const voces = crearVoces({ atacar: (midi, fuerza) => void ataques.push([midi, fuerza]), soltar: () => {} });
  voces.pulsar('a', 60, 0.4);
  voces.pulsar('b', 62);
  expect(ataques).toEqual([[60, 0.4], [62, 1]]);
});
